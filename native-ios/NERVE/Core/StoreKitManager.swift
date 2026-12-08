import Foundation
import RevenueCat

// NERVE's subscription state comes exclusively from RevenueCat.
// The identifier is the verified Better Auth user ID, never a local email or clinic slug.
@MainActor
final class StoreKitManager: ObservableObject {
    static let shared = StoreKitManager()

    @Published private(set) var products: [Package] = []
    @Published private(set) var isSubscribed = false
    @Published private(set) var subscriptionTierName = "Sin suscripción verificada"
    @Published private(set) var expirationDate: Date?
    @Published private(set) var isLoadingProducts = false
    @Published var purchaseErrorMessage: String?
    @Published var statusMessage: String?

    private var identifiedUserID: String?
    private init() {}

    var isTestStore: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }

    // Debug builds use RevenueCat Test Store and cannot charge real money.
    // Release builds use the iOS-specific public API key; actual sales
    // require configured App Store products and credentials first.
    private var sdkKey: String {
        #if DEBUG
        "test_TADuiMlkkINTbmwAAIfrsrxgvhF"
        #else
        "appl_zcqgsEjGclVuFxZCHJCSVHrSIGZ"
        #endif
    }

    func configure() {
        guard !Purchases.isConfigured else { return }
        #if DEBUG
        Purchases.logLevel = .debug
        #endif
        Purchases.configure(withAPIKey: sdkKey)
    }

    func identify(userID: String) async {
        guard !userID.isEmpty else { return }
        configure()
        if identifiedUserID != userID {
            clearCustomerState()
        }
        identifiedUserID = userID
        do {
            _ = try await Purchases.shared.logIn(userID)
            await updateSubscriptionStatus()
            await fetchProducts()
        } catch {
            clearCustomerState()
            purchaseErrorMessage = "No se pudo verificar tu suscripción: \(error.localizedDescription)"
        }
    }

    func forgetCurrentUser() async {
        clearCustomerState()
        identifiedUserID = nil
        if Purchases.isConfigured {
            _ = try? await Purchases.shared.logOut()
        }
    }

    private func clearCustomerState() {
        isSubscribed = false
        subscriptionTierName = "Sin suscripción verificada"
        expirationDate = nil
        products = []
        statusMessage = nil
    }

    private func apply(_ info: CustomerInfo) {
        guard identifiedUserID != nil else {
            clearCustomerState()
            return
        }
        if let clinic = info.entitlements.active["nerve_clinic"] {
            isSubscribed = true
            subscriptionTierName = "NERVE · Clínica"
            expirationDate = clinic.expirationDate
        } else if let solo = info.entitlements.active["nerve_solo"] {
            isSubscribed = true
            subscriptionTierName = "NERVE · Médico independiente"
            expirationDate = solo.expirationDate
        } else {
            isSubscribed = false
            subscriptionTierName = "Sin suscripción verificada"
            expirationDate = nil
        }
    }

    func fetchProducts() async {
        guard identifiedUserID != nil else { return }
        configure()
        isLoadingProducts = true
        defer { isLoadingProducts = false }
        do {
            let offerings = try await Purchases.shared.offerings()
            products = offerings.current?.availablePackages ?? []
            if products.isEmpty {
                statusMessage = "Los planes de pago aún no están disponibles en esta tienda. Las funciones gratuitas siguen accesibles."
            } else {
                statusMessage = nil
            }
        } catch {
            products = []
            purchaseErrorMessage = "No se pudieron consultar los planes: \(error.localizedDescription)"
        }
    }

    func updateSubscriptionStatus() async {
        guard identifiedUserID != nil else {
            clearCustomerState()
            return
        }
        configure()
        do {
            let customerInfo = try await Purchases.shared.customerInfo()
            apply(customerInfo)
        } catch {
            isSubscribed = false
            subscriptionTierName = "Suscripción sin verificar"
            purchaseErrorMessage = "Verificación no disponible: \(error.localizedDescription)"
        }
    }

    func purchase(product: Package) async -> Bool {
        guard identifiedUserID != nil else {
            purchaseErrorMessage = "Inicia sesión para contratar un plan."
            return false
        }
        purchaseErrorMessage = nil
        statusMessage = nil
        do {
            let (_, info, userCancelled) = try await Purchases.shared.purchase(package: product)
            if userCancelled {
                statusMessage = "Compra cancelada."
                return false
            }
            apply(info)
            if isSubscribed {
                statusMessage = isTestStore
                    ? "Suscripción de prueba activada en RevenueCat."
                    : "Suscripción verificada correctamente."
            }
            return isSubscribed
        } catch {
            purchaseErrorMessage = "No se completó la compra: \(error.localizedDescription)"
            return false
        }
    }

    func restorePurchases() async {
        guard identifiedUserID != nil else {
            purchaseErrorMessage = "Inicia sesión primero."
            return
        }
        purchaseErrorMessage = nil
        statusMessage = nil
        do {
            let customerInfo = try await Purchases.shared.restorePurchases()
            apply(customerInfo)
            statusMessage = isSubscribed ? "Suscripción restaurada." : "No encontramos compras activas."
        } catch {
            purchaseErrorMessage = "No se pudieron restaurar las compras: \(error.localizedDescription)"
        }
    }
}
