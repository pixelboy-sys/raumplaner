import ARKit
import AVFoundation
import Capacitor
import RoomPlan
import UIKit

/// Startseite der App: der normale Capacitor-Bildschirm, ergänzt um das Scan-Plugin.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(RoomScanPlugin())
    }
}

/// Brücke zur Web-App. Der Scan landet in Documents/scan.json und wird nach jedem Raum gesichert.
/// So bleibt er erhalten, auch wenn iOS die Web-Ansicht während eines langen Scans aus dem Speicher wirft.
/// Das Ereignis „scanFertig“ sagt der Web-App nur, dass sie die Datei lesen soll.
@objc(RoomScanPlugin)
class RoomScanPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "RoomScanPlugin"
    let jsName = "RoomScan"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resetZoom", returnType: CAPPluginReturnPromise)
    ]

    @objc func isSupported(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
            call.resolve(["supported": RoomCaptureSession.isSupported, "version": version])
        }
    }

    @objc func resetZoom(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.scrollView.setZoomScale(1, animated: false)
            call.resolve()
        }
    }

    static let datei = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("scan.json")

    static func sichere(_ raeume: [CapturedRoom]) throws {
        let daten = try JSONSerialization.data(withJSONObject: ["offen": true, "rooms": raeume.map(alsDaten)] as [String: Any])
        try daten.write(to: datei, options: .atomic)
    }

    @objc func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard RoomCaptureSession.isSupported else {
                call.reject("Dieses Gerät hat keinen Laserscanner.")
                return
            }
            AVCaptureDevice.requestAccess(for: .video) { erlaubt in
                DispatchQueue.main.async {
                    guard erlaubt else {
                        call.reject("Die Kamera ist gesperrt. Erlaube sie in den Einstellungen unter Raumplaner.")
                        return
                    }
                    guard let start = self?.bridge?.viewController else {
                        call.reject("Der Scan konnte nicht geöffnet werden.")
                        return
                    }
                    let scanner = RoomScanViewController()
                    scanner.modalPresentationStyle = .fullScreen
                    scanner.fertig = { self?.notifyListeners("scanFertig", data: [:]) }
                    start.present(scanner, animated: true) { call.resolve() }
                }
            }
        }
    }

    // Maße in Metern, Lage als 4x4-Matrix in Spaltenreihenfolge
    private static func alsDaten(_ raum: CapturedRoom) -> [String: Any] {
        return [
            "walls": raum.walls.map(flaeche),
            "doors": raum.doors.map(flaeche),
            "windows": raum.windows.map(flaeche),
            "openings": raum.openings.map(flaeche),
            "floors": raum.floors.map(flaeche),
            "objects": raum.objects.map { objekt -> [String: Any] in
                var daten = grund(objekt.dimensions, objekt.transform)
                daten["type"] = typ(objekt.category)
                return daten
            }
        ]
    }

    private static func flaeche(_ teil: CapturedRoom.Surface) -> [String: Any] {
        var daten = grund(teil.dimensions, teil.transform)
        daten["corners"] = teil.polygonCorners.map { [zahl($0.x), zahl($0.y), zahl($0.z)] }
        return daten
    }

    private static func grund(_ mass: simd_float3, _ lage: simd_float4x4) -> [String: Any] {
        let c = lage.columns
        let matrix: [Double] = [c.0, c.1, c.2, c.3].flatMap { [zahl($0.x), zahl($0.y), zahl($0.z), zahl($0.w)] }
        return ["w": zahl(mass.x), "h": zahl(mass.y), "d": zahl(mass.z), "m": matrix]
    }

    // JSON kennt kein „unendlich“ und kein „keine Zahl“
    private static func zahl(_ wert: Float) -> Double { wert.isFinite ? Double(wert) : 0 }

    private static func typ(_ art: CapturedRoom.Object.Category) -> String {
        switch art {
        case .storage: return "storage"
        case .refrigerator: return "refrigerator"
        case .stove: return "stove"
        case .oven: return "oven"
        case .bed: return "bed"
        case .sink: return "sink"
        case .washerDryer: return "washerDryer"
        case .dishwasher: return "dishwasher"
        case .toilet: return "toilet"
        case .bathtub: return "bathtub"
        case .table: return "table"
        case .sofa: return "sofa"
        case .chair: return "chair"
        case .television: return "television"
        default: return "other"
        }
    }
}

/// Vollbild-Scan. Alle Räume laufen in derselben AR-Sitzung, dadurch liegen sie hinterher richtig zueinander.
@objc(RoomScanViewController)
class RoomScanViewController: UIViewController, RoomCaptureViewDelegate {
    var fertig: (() -> Void)?

    private enum Zustand { case scannt, rechnet, geprueft }
    private var zustand = Zustand.scannt
    private var raeume: [CapturedRoom] = []
    private var ansicht: RoomCaptureView!
    private let hinweis = UILabel()
    private let abbrechen = UIButton(type: .system)
    private let nochmal = UIButton(type: .system)
    private let weiter = UIButton(type: .system)
    private let ende = UIButton(type: .system)
    private let rad = UIActivityIndicatorView(style: .large)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        ansicht = RoomCaptureView(frame: view.bounds)
        ansicht.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        ansicht.delegate = self
        view.addSubview(ansicht)

        richteEin(abbrechen, "Abbrechen", #selector(tippAbbrechen))
        richteEin(nochmal, "Raum wiederholen", #selector(tippNochmal))
        richteEin(weiter, "Raum fertig", #selector(tippWeiter), gelb: true)
        richteEin(ende, "Wohnung fertig", #selector(tippEnde))

        hinweis.textColor = .white
        hinweis.font = .preferredFont(forTextStyle: .headline)
        hinweis.numberOfLines = 0
        hinweis.textAlignment = .center
        hinweis.backgroundColor = UIColor.black.withAlphaComponent(0.65)
        hinweis.layer.cornerRadius = 10
        hinweis.clipsToBounds = true
        rad.color = .white

        let unten = UIStackView(arrangedSubviews: [nochmal, ende, weiter])
        unten.spacing = 10
        for teil in [abbrechen, hinweis, unten, rad] as [UIView] {
            teil.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(teil)
        }
        let rand = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            abbrechen.topAnchor.constraint(equalTo: rand.topAnchor, constant: 12),
            abbrechen.leadingAnchor.constraint(equalTo: rand.leadingAnchor, constant: 16),
            unten.bottomAnchor.constraint(equalTo: rand.bottomAnchor, constant: -20),
            unten.centerXAnchor.constraint(equalTo: rand.centerXAnchor),
            hinweis.bottomAnchor.constraint(equalTo: unten.topAnchor, constant: -14),
            hinweis.centerXAnchor.constraint(equalTo: rand.centerXAnchor),
            hinweis.widthAnchor.constraint(lessThanOrEqualTo: rand.widthAnchor, constant: -40),
            rad.centerXAnchor.constraint(equalTo: rand.centerXAnchor),
            rad.centerYAnchor.constraint(equalTo: rand.centerYAnchor)
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        UIApplication.shared.isIdleTimerDisabled = true
        starte()
    }

    private func richteEin(_ knopf: UIButton, _ titel: String, _ aktion: Selector, gelb: Bool = false) {
        var stil = UIButton.Configuration.filled()
        stil.title = titel
        stil.baseBackgroundColor = gelb ? UIColor(red: 1, green: 0.82, blue: 0.12, alpha: 1) : .white
        stil.baseForegroundColor = .black
        stil.contentInsets = NSDirectionalEdgeInsets(top: 13, leading: 18, bottom: 13, trailing: 18)
        knopf.configuration = stil
        knopf.addTarget(self, action: aktion, for: .touchUpInside)
    }

    private func starte() {
        setze(.scannt)
        ansicht.captureSession.run(configuration: RoomCaptureSession.Configuration())
    }

    private func setze(_ neu: Zustand) {
        zustand = neu
        nochmal.isHidden = neu != .geprueft
        ende.isHidden = neu != .geprueft
        weiter.isHidden = neu == .rechnet
        weiter.configuration?.title = neu == .geprueft ? "Nächster Raum" : "Raum fertig"
        if neu == .rechnet { rad.startAnimating() } else { rad.stopAnimating() }
        switch neu {
        case .scannt: hinweis.text = "  Raum \(raeume.count + 1): langsam an allen Wänden entlang schwenken  "
        case .rechnet: hinweis.text = "  Der Raum wird berechnet  "
        case .geprueft: hinweis.text = "  \(raeume.count) \(raeume.count == 1 ? "Raum" : "Räume") erfasst. Geh in den nächsten Raum und tippe dort auf „Nächster Raum“. App dabei offen lassen.  "
        }
    }

    @objc private func tippWeiter() {
        switch zustand {
        case .scannt:
            setze(.rechnet)
            ansicht.captureSession.stop(pauseARSession: false)
        case .geprueft: starte()
        case .rechnet: break
        }
    }

    @objc private func tippNochmal() {
        raeume.removeLast()
        starte()
    }

    @objc private func tippEnde() { schliesse() }

    @objc private func tippAbbrechen() {
        guard !raeume.isEmpty else { return schliesse() }
        let frage = UIAlertController(title: "Scan beenden?", message: "Fertige Räume kannst du behalten.", preferredStyle: .alert)
        frage.addAction(UIAlertAction(title: "Fertige Räume behalten", style: .default) { [weak self] _ in self?.schliesse() })
        frage.addAction(UIAlertAction(title: "Alles verwerfen", style: .destructive) { [weak self] _ in
            try? FileManager.default.removeItem(at: RoomScanPlugin.datei)
            self?.schliesse()
        })
        frage.addAction(UIAlertAction(title: "Weiter scannen", style: .cancel))
        present(frage, animated: true)
    }

    private func schliesse() {
        ansicht.delegate = nil
        ansicht.captureSession.stop()
        UIApplication.shared.isIdleTimerDisabled = false
        dismiss(animated: true) { [fertig] in fertig?() }
    }

    private func zeigeFehler(_ fehler: Error) {
        let meldung = UIAlertController(title: "Dieser Raum hat nicht geklappt", message: fehler.localizedDescription, preferredStyle: .alert)
        meldung.addAction(UIAlertAction(title: "Raum neu scannen", style: .default) { [weak self] _ in self?.starte() })
        meldung.addAction(UIAlertAction(title: "Scan beenden", style: .cancel) { [weak self] _ in self?.schliesse() })
        present(meldung, animated: true)
    }

    // MARK: RoomCaptureViewDelegate

    func captureView(shouldPresent roomDataForProcessing: CapturedRoomData, error: Error?) -> Bool {
        if let error {
            DispatchQueue.main.async { self.zeigeFehler(error) }
            return false
        }
        return true
    }

    func captureView(didPresent processedResult: CapturedRoom, error: Error?) {
        DispatchQueue.main.async {
            if let error { return self.zeigeFehler(error) }
            self.raeume.append(processedResult)
            do { try RoomScanPlugin.sichere(self.raeume) } catch {
                self.raeume.removeLast()
                return self.zeigeFehler(error)
            }
            self.setze(.geprueft)
        }
    }
}
