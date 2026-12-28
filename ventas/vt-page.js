/* Llévatelo · base de las páginas públicas de Ventas (cliente, proveedor y catálogo) */
(function(){
const FB = {"apiKey": "AIzaSyB5lHsxjTgIhekIHUm0TBPs7zyLzvWbclM", "authDomain": "llevatelo-aliados.firebaseapp.com", "projectId": "llevatelo-aliados", "storageBucket": "llevatelo-aliados.firebasestorage.app", "messagingSenderId": "923491901984", "appId": "1:923491901984:web:9c7fbfd99043f66961d245"};
const RECAPTCHA_KEY = '6LdawzIuAAAAAGfCZKudFdvDKSEngW-L7DWaUQIL';
window.VTP = {
  init() { if (!firebase.apps.length) firebase.initializeApp(FB);
    try { if (firebase.appCheck) firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), true); } catch (e) {}
    if (firebase.auth) firebase.auth().languageCode = 'es'; return firebase; },
  $: id => document.getElementById(id),
  esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
  err: e => ({'auth/invalid-email': 'Revisa el correo.', 'auth/invalid-action-code': 'El enlace ya se usó o venció. Pide uno nuevo.', 'auth/expired-action-code': 'El enlace venció. Pide uno nuevo.', 'auth/network-request-failed': 'Sin conexión. Revisa tu internet.', 'permission-denied': 'Este enlace no es válido o ya venció.', 'auth/operation-not-allowed': 'El acceso por enlace todavía no está habilitado.', 'auth/admin-restricted-operation': 'El acceso por enlace todavía no está habilitado.'})[e && e.code] || (e && e.message) || 'Ocurrió un error. Intenta de nuevo.'
};
})();
