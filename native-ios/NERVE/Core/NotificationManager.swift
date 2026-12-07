import Foundation
import UserNotifications

class NotificationManager {
    static let shared = NotificationManager()

    private init() {}

    // MARK: - Solicitar Permiso de Notificaciones Nativas en iOS
    func requestAuthorization() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
            if granted {
                print("✅ Permiso de notificaciones nativas concedido.")
            } else if let error = error {
                print("❌ Error al solicitar permisos de notificaciones: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - Programar Notificación Nativa de Vencimiento de Suscripción / Prueba
    func scheduleSubscriptionExpirationNotification(daysRemaining: Int) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["sub_expiration_warning"])

        guard daysRemaining <= 3 else { return }

        let content = UNMutableNotificationContent()
        content.title = "⚠️ Aviso de Suscripción NERVE"
        if daysRemaining <= 0 {
            content.body = "Tu periodo de prueba ha finalizado. Suscríbete al Plan Individual ($149 MXN/mes) para continuar usando tus expedientes y agenda."
        } else {
            content.body = "Tu periodo de prueba de NERVE vencerá en \(daysRemaining) días. Activa tu plan para evitar interrupciones."
        }
        content.sound = .default

        // Disparar a las 9:00 AM del siguiente día
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 10, repeats: false)
        let request = UNNotificationRequest(identifier: "sub_expiration_warning", content: content, trigger: trigger)

        center.add(request) { error in
            if let error = error {
                print("Error programando notificación de suscripción: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - Programar Recordatorio Nativo de Cita Médica
    func scheduleAppointmentReminder(patientName: String, appointmentTime: Date) {
        let reminderDate = appointmentTime.addingTimeInterval(-3600) // 1 hora antes de la consulta
        guard reminderDate > Date() else { return }

        let content = UNMutableNotificationContent()
        content.title = "🗓️ Recordatorio de Consulta Médica"

        let timeFormatter = DateFormatter()
        timeFormatter.locale = Locale(identifier: "es_MX")
        timeFormatter.dateFormat = "hh:mm a"
        let timeStr = timeFormatter.string(from: appointmentTime)

        content.body = "Tienes una cita programada con \(patientName) a las \(timeStr)."
        content.sound = .default

        let components = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: reminderDate)
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
        let request = UNNotificationRequest(identifier: "app_reminder_\(UUID().uuidString)", content: content, trigger: trigger)

        UNUserNotificationCenter.current().add(request) { error in
            if let error = error {
                print("Error programando recordatorio de cita: \(error.localizedDescription)")
            }
        }
    }
}
