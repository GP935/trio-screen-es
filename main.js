// ===== CONFIG =====
// TODO antes de producción: sustituir por las Price ID reales de Stripe (modo live)
const CONFIG = {
  stripePublicKey: 'pk_test_XXXXX',
  successUrl: window.location.origin + '/gracias.html',
  cancelUrl: window.location.origin + '/#catalogo',
};

const PRODUCTS = {
  soporte: { priceId: 'price_SOPORTE_XXXX', name: 'Soporte Ergonómico Ventilado', amount: 2499 },
  extensor: { priceId: 'price_EXTENSOR_XXXX', name: 'Extensor de Pantalla Triple', amount: 11900 },
};

// ===== STRIPE =====
function loadStripe(publicKey) {
  return new Promise((resolve, reject) => {
    if (window.Stripe) return resolve(window.Stripe(publicKey));
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    script.onload = () => resolve(window.Stripe(publicKey));
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function handleBuyClick(button) {
  if (button.disabled) return;
  const productKey = button.dataset.product;
  const product = PRODUCTS[productKey];
  if (!product) return;

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Procesando...';

  try {
    const stripe = await loadStripe(CONFIG.stripePublicKey);
    trackEvent('InitiateCheckout', { content_name: product.name, value: product.amount / 100, currency: 'EUR' });

    const successUrl = new URL(CONFIG.successUrl);
    successUrl.searchParams.set('producto', productKey);

    const { error } = await stripe.redirectToCheckout({
      lineItems: [{ price: product.priceId, quantity: 1 }],
      mode: 'payment',
      successUrl: successUrl.toString(),
      cancelUrl: CONFIG.cancelUrl,
      locale: 'es',
      clientReferenceId: `producto:${productKey}`,
    });

    if (error) throw error;
  } catch (err) {
    button.disabled = false;
    button.textContent = originalText;
    showInlineError(button, 'No se pudo iniciar el pago. Inténtalo de nuevo.');
  }
}

function showInlineError(button, message) {
  const el = document.createElement('p');
  el.textContent = message;
  el.style.color = '#ef4444';
  el.style.fontSize = '0.85rem';
  el.style.marginTop = '0.5rem';
  button.insertAdjacentElement('afterend', el);
  setTimeout(() => el.remove(), 5000);
}

function initStripe() {
  document.querySelectorAll('[data-action="buy"]').forEach((btn) => {
    btn.addEventListener('click', () => handleBuyClick(btn));
  });
}

// ===== FAQ =====
function initFaq() {
  document.querySelectorAll('[data-faq-trigger]').forEach((trigger) => {
    const item = trigger.closest('[data-faq-item]');
    const answer = item.querySelector('[data-faq-answer]');

    const toggle = () => {
      const isOpen = item.classList.contains('is-open');
      document.querySelectorAll('[data-faq-item]').forEach((i) => {
        i.classList.remove('is-open');
        i.querySelector('[data-faq-answer]').style.maxHeight = null;
      });
      if (!isOpen) {
        item.classList.add('is-open');
        answer.style.maxHeight = answer.scrollHeight + 'px';
      }
    };

    trigger.addEventListener('click', toggle);
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

// ===== STICKY HEADER =====
function initStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  window.addEventListener('scroll', () => {
    header.classList.toggle('is-scrolled', window.scrollY > 60);
  }, { passive: true });
}

// ===== ANIMATIONS =====
function initAnimations() {
  const els = document.querySelectorAll('.fade-in');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach((el) => observer.observe(el));
}

// ===== CONFIRMATION PAGE =====
function initConfirmationPage() {
  if (!window.location.pathname.includes('gracias')) return;
  const params = new URLSearchParams(window.location.search);
  const productKey = params.get('producto');
  const product = PRODUCTS[productKey];
  const details = document.querySelector('[data-order-details]');
  if (product && details) {
    details.innerHTML = `<p>Producto: <strong>${product.name}</strong></p>`;
  }
}

// ===== TRACKING (Meta Pixel + hook para Conversions API server-side) =====
function trackEvent(name, params) {
  if (window.fbq) window.fbq('track', name, params);
  if (window.gtag) window.gtag('event', name, params);
  // NOTA: para Conversions API (server-side), este mismo evento debe
  // enviarse también desde el backend que procese el webhook de Stripe,
  // usando el mismo event_id para que Meta deduplique automáticamente.
}

document.addEventListener('DOMContentLoaded', () => {
  initStripe();
  initFaq();
  initStickyHeader();
  initAnimations();
  initConfirmationPage();
});
