import UIKit

class PrescriptionPDFHelper {
    static func generatePrescriptionPDF(
        doctor: DoctorProfileModel?,
        patientName: String,
        diagnosis: String,
        medications: [(name: String, dosage: String, instructions: String)],
        generalInstructions: String = ""
    ) -> Data {
        let pdfMetaData = [
            kCGPDFContextCreator: "NERVE Health Systems",
            kCGPDFContextAuthor: doctor?.fullName ?? "Médico",
            kCGPDFContextTitle: "Receta Médica - \(patientName)"
        ]
        let format = UIGraphicsPDFRendererFormat()
        format.documentInfo = pdfMetaData as [String: Any]

        let pageWidth: CGFloat = 612 // 8.5 x 11 inches at 72 dpi (Letter)
        let pageHeight: CGFloat = 792
        let pageRect = CGRect(x: 0, y: 0, width: pageWidth, height: pageHeight)

        let renderer = UIGraphicsPDFRenderer(bounds: pageRect, format: format)

        let data = renderer.pdfData { (context) in
            context.beginPage()

            let margin: CGFloat = 40
            var currentY: CGFloat = 40

            // 1. ENCABEZADO MÉDICO Y CONSULTORIO
            let headerBgRect = CGRect(x: margin, y: currentY, width: pageWidth - margin * 2, height: 95)
            let path = UIBezierPath(roundedRect: headerBgRect, cornerRadius: 12)
            UIColor(red: 0.05, green: 0.15, blue: 0.20, alpha: 1.0).setFill()
            path.fill()

            let doctorTitle = "Dr(a). \(doctor?.fullName ?? "Médico Especialista")"
            let specialtyText = "\(doctor?.specialty ?? "Medicina General")  |  Cédula Prof.: \(doctor?.licenseNumber ?? "12345678")"
            let clinicText = "\(doctor?.clinicName ?? "Consultorio Médico Privado")"
            let addressText = "Tel: \(doctor?.clinicPhone ?? "")  •  \(doctor?.clinicAddress ?? "")"

            let doctorAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.boldSystemFont(ofSize: 18),
                .foregroundColor: UIColor.white
            ]
            let subAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 11),
                .foregroundColor: UIColor(red: 0.35, green: 0.82, blue: 0.76, alpha: 1.0)
            ]
            let clinicAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 10),
                .foregroundColor: UIColor.lightGray
            ]

            doctorTitle.draw(at: CGPoint(x: margin + 16, y: currentY + 14), withAttributes: doctorAttrs)
            specialtyText.draw(at: CGPoint(x: margin + 16, y: currentY + 40), withAttributes: subAttrs)
            clinicText.draw(at: CGPoint(x: margin + 16, y: currentY + 58), withAttributes: clinicAttrs)
            if !(doctor?.clinicAddress ?? "").isEmpty || !(doctor?.clinicPhone ?? "").isEmpty {
                addressText.draw(at: CGPoint(x: margin + 16, y: currentY + 72), withAttributes: clinicAttrs)
            }

            currentY += 110

            // 2. DATOS DEL PACIENTE, DIAGNÓSTICO Y FECHA
            let df = DateFormatter()
            df.locale = Locale(identifier: "es_MX")
            df.dateFormat = "dd 'de' MMMM 'de' yyyy"
            let dateStr = df.string(from: Date())

            let patientBox = CGRect(x: margin, y: currentY, width: pageWidth - margin * 2, height: 48)
            let pPath = UIBezierPath(roundedRect: patientBox, cornerRadius: 8)
            UIColor(red: 0.96, green: 0.97, blue: 0.98, alpha: 1.0).setFill()
            pPath.fill()
            let pBorder = UIBezierPath(roundedRect: patientBox, cornerRadius: 8)
            UIColor(red: 0.85, green: 0.88, blue: 0.90, alpha: 1.0).setStroke()
            pBorder.lineWidth = 1
            pBorder.stroke()

            let patientLabelAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 11), .foregroundColor: UIColor.darkGray]
            let patientValAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 13), .foregroundColor: UIColor.black]

            "PACIENTE:".draw(at: CGPoint(x: margin + 12, y: currentY + 8), withAttributes: patientLabelAttrs)
            patientName.draw(at: CGPoint(x: margin + 78, y: currentY + 6), withAttributes: patientValAttrs)

            "FECHA:".draw(at: CGPoint(x: pageWidth - margin - 200, y: currentY + 8), withAttributes: patientLabelAttrs)
            dateStr.draw(at: CGPoint(x: pageWidth - margin - 150, y: currentY + 6), withAttributes: patientValAttrs)

            if !diagnosis.isEmpty {
                "DIAGNÓSTICO:".draw(at: CGPoint(x: margin + 12, y: currentY + 28), withAttributes: patientLabelAttrs)
                diagnosis.draw(at: CGPoint(x: margin + 98, y: currentY + 26), withAttributes: patientValAttrs)
            }

            currentY += 65

            // 3. SECCIÓN FÁRMACOS (Rx / RECETA MÉDICA)
            let rxAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.boldSystemFont(ofSize: 22),
                .foregroundColor: UIColor(red: 0.05, green: 0.55, blue: 0.60, alpha: 1.0)
            ]
            "Rx  /  PRESCRIPCIÓN MÉDICA".draw(at: CGPoint(x: margin, y: currentY), withAttributes: rxAttrs)

            currentY += 34

            var medIndex = 1
            for med in medications {
                guard !med.name.trimmingCharacters(in: .whitespaces).isEmpty else { continue }

                let medTitle = "\(medIndex). \(med.name)"
                let medTitleAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 13), .foregroundColor: UIColor.black]
                medTitle.draw(at: CGPoint(x: margin + 8, y: currentY), withAttributes: medTitleAttrs)

                currentY += 18

                var detailText = ""
                if !med.dosage.isEmpty { detailText += "Dosis: \(med.dosage)   " }
                if !med.instructions.isEmpty { detailText += "Indicaciones: \(med.instructions)" }

                if !detailText.isEmpty {
                    let detailAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 11), .foregroundColor: UIColor.darkGray]
                    detailText.draw(at: CGPoint(x: margin + 24, y: currentY), withAttributes: detailAttrs)
                    currentY += 18
                }
                currentY += 6
                medIndex += 1
            }

            if !generalInstructions.trimmingCharacters(in: .whitespaces).isEmpty {
                currentY += 12
                let genTitleAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 12), .foregroundColor: UIColor.darkGray]
                "INDICACIONES Y RECOMENDACIONES GENERALES:".draw(at: CGPoint(x: margin + 8, y: currentY), withAttributes: genTitleAttrs)
                currentY += 16
                let genBodyAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 11), .foregroundColor: UIColor.black]
                let textRect = CGRect(x: margin + 8, y: currentY, width: pageWidth - margin * 2 - 16, height: 100)
                generalInstructions.draw(in: textRect, withAttributes: genBodyAttrs)
            }

            // 4. FIRMA DEL MÉDICO Y LEYENDA LEGAL EN PIE DE PÁGINA
            let footerY = pageHeight - 110
            let linePath = UIBezierPath()
            linePath.move(to: CGPoint(x: pageWidth / 2 - 110, y: footerY))
            linePath.addLine(to: CGPoint(x: pageWidth / 2 + 110, y: footerY))
            UIColor.darkGray.setStroke()
            linePath.lineWidth = 1
            linePath.stroke()

            let sigAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 12), .foregroundColor: UIColor.black]
            let sigText = "Dr(a). \(doctor?.fullName ?? "Médico Firmante")"
            let sigSize = sigText.size(withAttributes: sigAttrs)
            sigText.draw(at: CGPoint(x: (pageWidth - sigSize.width) / 2, y: footerY + 6), withAttributes: sigAttrs)

            let labelText = doctor?.signatureLabel ?? "Firma y Cédula Profesional del Médico"
            let labelAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 10), .foregroundColor: UIColor.gray]
            let labelSize = labelText.size(withAttributes: labelAttrs)
            labelText.draw(at: CGPoint(x: (pageWidth - labelSize.width) / 2, y: footerY + 22), withAttributes: labelAttrs)

            let footAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.italicSystemFont(ofSize: 9), .foregroundColor: UIColor.lightGray]
            let footerStr = doctor?.footerText ?? "Esta receta es un documento médico oficial generado por NERVE Health Systems."
            let footSize = footerStr.size(withAttributes: footAttrs)
            footerStr.draw(at: CGPoint(x: (pageWidth - footSize.width) / 2, y: pageHeight - 40), withAttributes: footAttrs)
        }

        return data
    }

    static func printPrescription(pdfData: Data) {
        let printController = UIPrintInteractionController.shared
        let printInfo = UIPrintInfo(dictionary: nil)
        printInfo.outputType = .general
        printInfo.jobName = "Receta Médica"
        printController.printInfo = printInfo
        printController.printingItem = pdfData
        printController.present(animated: true, completionHandler: nil)
    }

    static func sharePrescription(pdfData: Data, patientName: String) {
        let cleanName = patientName.replacingOccurrences(of: " ", with: "_")
        let tempUrl = FileManager.default.temporaryDirectory.appendingPathComponent("Receta_Medica_\(cleanName).pdf")
        try? pdfData.write(to: tempUrl)

        let activityVC = UIActivityViewController(activityItems: [tempUrl], applicationActivities: nil)
        
        if let topVC = UIApplication.shared.keyWindowPresentedController {
            topVC.present(activityVC, animated: true)
        }
    }
}

extension UIApplication {
    var keyWindowPresentedController: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap { $0.windows }.first(where: { $0.isKeyWindow })
        var topController = window?.rootViewController
        while let presented = topController?.presentedViewController {
            topController = presented
        }
        return topController
    }
}
