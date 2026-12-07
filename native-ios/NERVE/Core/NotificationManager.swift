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

    // Subscription plans are not live or gated yet. Never invent an expiry,
    // price, or lockout of medical records via a local notification.
    // Keep a safe entry point for older callers until verified billing exists.
    func scheduleSubscriptionExpirationNotification(daysRemaining: Int) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(
            withIdentifiers: ["sub_expiration_warning"]
        )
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
