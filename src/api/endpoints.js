export const ENDPOINTS = {
    // Auth
    CAMPMANAGER_LOGIN: 'https://cbackend.xraidigital.com/api/campmanager/login/',
    LOGIN: '/auth/login',
    SIGNUP: '/auth/signup',
    SET_PASSWORD: '/auth/set_password',
    VERIFY_SESSION: '/auth/verify_session',
    SEND_LOGIN_OTP: '/auth/send_login_otp',
    LOGIN_WITH_OTP: '/auth/login_with_otp',
    FORGET_MPIN: '/auth/forget_mpin',
    VERIFY_OTP: '/auth/verify_otp',
    UPDATE_PASSWORD: '/auth/update_password',
    TRACKING: '/tracking/',

    // Booking
    DASHBOARD_STATS: '/booking/dashboard_stats',
    ALL_BOOKINGS: '/booking/all_bookings',
    TECHNICIAN_BOOKINGS: '/booking/technician_bookings',
    PATIENT_BOOKINGS: '/booking/patient_bookings',
    GET_SLOTS: '/booking/get_slots',
    GET_SERVICES: '/booking/get_services',
    GET_PRICE: '/booking/get_price',
    SAVE_BOOKING: '/booking/save',
    UPDATE_BOOKING: '/booking/update',
    LAST_BOOKING: '/booking/get_last_booking',
    BOOKING_DETAILS: '/booking/details',
    UPLOAD_FILE: '/booking/upload_file',
    UPLOAD_PRESCRIPTION: '/booking/upload_prescription',
    UPLOAD_IMAGE: '/booking/upload_image',
    UPDATE_BOOKING_STATUS: '/booking/update_booking_status',
    UPDATE_PAYMENT_STATUS: '/booking/update_payment_status',

    // Razorpay & Wallet Payments
    PAYMENT_CREATE_ORDER: '/payment/create_order',
    PAYMENT_VERIFY: '/payment/verify',
    PAYMENT_BOOKING_STATUS: (id) => `/payment/booking/${id}`,
    WALLET_BALANCE: '/wallet/balance',
    WALLET_CREATE_RECHARGE: '/wallet/create_recharge',
    WALLET_VERIFY_RECHARGE: '/wallet/verify_recharge',
    WALLET_PAY_BOOKING: '/wallet/pay_booking',

    // Rural Health (Channel Partner)
    RURAL_PACKAGES: 'https://cbackend.xraidigital.com/api/packages/',
    CBACKEND_SERVICES: 'https://cbackend.xraidigital.com/api/services/',
    RURAL_FAMILIES: 'https://cbackend.xraidigital.com/api/rural-health/families/',
    RURAL_MEMBERS: 'https://cbackend.xraidigital.com/api/rural-health/members/',


    // AI-Powered Health Insurance Underwriting (cbackend)
    UNDERWRITING_ASSESSMENTS: 'https://cbackend.xraidigital.com/api/underwriting/assessments/',
    UNDERWRITING_ASSESSMENT_DETAIL: (id) => `https://cbackend.xraidigital.com/api/underwriting/assessments/${encodeURIComponent(id)}/`,
    UNDERWRITING_ASSESSMENT_SUBMIT: (id) => `https://cbackend.xraidigital.com/api/underwriting/assessments/${encodeURIComponent(id)}/submit/`,
    UNDERWRITING_MEMBER_ASSESSMENTS: (memberId) => `https://cbackend.xraidigital.com/api/underwriting/family-members/${encodeURIComponent(memberId)}/assessments/`,

    // Masters
    LOCATIONS: '/locations/',
    SERVICE_GROUPS: '/service-groups/',
    SERVICES: '/services/',
    OFFER_MASTER: '/offer-master/',
    OFFER_LOCATIONS: '/offer-locations/',
    OFFER_SERVICE_GROUPS: '/offer-service-groups/',
    PRICE_RATE_MASTER: '/price-rate-master/',
    PRICE_RATE_MASTER_LOCATIONS: '/price-rate-master-locations/',
    USER_TYPES: '/user-types/',
    VISIT_TYPE_MASTER: '/visit-type-master/',
    SLOT_MASTER: '/slot-master/',
    USERS: '/users/',
    SERVICE_PROVIDERS: '/service-providers/',
    PATIENTS: '/patients/',
    DPDP_CONSENTS: '/dpdp-consents/',
    DPDP_MY_CONSENT: '/dpdp-consents/my-consent/',

    // Consultant Exam Portal & Admin Management
    CONSULTANT_EXAM: '/consultant/exam/',
    CONSULTANT_EXAM_SUBMIT: '/consultant/exam/submit/',
    CONSULTANT_SUBMISSIONS: '/consultant/submissions/',
    CONSULTANT_SUBMISSION_DETAIL: (id) => `/consultant/submissions/${id}/`,
    CONSULTANT_SUBMISSION_DOWNLOAD: (id) => `/consultant/submissions/${id}/download/`,
    CONSULTANT_SUBMISSIONS_EXPORT_CSV: '/consultant/submissions/export-csv/',

    // Technician Onboarding
    TECHNICIAN_ONBOARDING_SUBMIT: '/technician-onboarding/submit',
    TECHNICIAN_ONBOARDING_ADMIN: '/technician-onboarding/admin',

    // Partner Billing Profiles & Accounts Dashboard
    PARTNER_PROFILES: '/partner-profiles/',
    PARTNER_AVAILABLE: '/partner-profiles/available-partners/',
    PARTNER_SYNC: '/partner-profiles/sync-partners/',
    PARTNER_SERVICE_RATES: '/partner-service-rates/',
    ACCOUNTS_SUMMARY: '/accounts/summary',
    ACCOUNTS_BILLABLE_PARTNERS: '/accounts/billable-partners',
    ACCOUNTS_BILLABLE_CASES: '/accounts/billable-cases',
    ACCOUNTS_INVOICES: '/accounts/invoices/',
    ACCOUNTS_INVOICE_DETAIL: (id) => `/accounts/invoices/${id}/`,
    ACCOUNTS_INVOICE_CASES: (id) => `/accounts/invoices/${id}/cases/`,

    // Contact Us Submissions & Admin Operations Inbox
    CONTACT_US_SUBMIT: '/contact-us/',
    ADMIN_CONTACT_INQUIRIES: '/admin/contact-inquiries/',
    ADMIN_CONTACT_INQUIRY_DETAIL: (id) => `/admin/contact-inquiries/${id}/`,
};