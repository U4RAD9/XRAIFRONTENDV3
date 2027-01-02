import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';

let razorpayScriptPromise = null;

/**
 * Dynamically loads Razorpay Checkout JS once and caches the script load promise.
 */
export function loadRazorpayScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }
  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const cleanPrefillText = (val) => {
  const s = String(val ?? '').trim();
  if (!s || ['n/a', 'na', 'null', 'undefined', 'none', '-'].includes(s.toLowerCase())) {
    return '';
  }
  return s;
};

const cleanPrefillContact = (val) => {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return '';
};

const cleanPrefillEmail = (val) => {
  const s = cleanPrefillText(val);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
};

/**
 * Creates/updates a full-screen confirmation modal above Razorpay's iframe layer.
 */
function createPaymentStatusOverlay() {
  const existing = document.getElementById('xrai-razorpay-status-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'xrai-razorpay-status-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,0.62);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;';

  const card = document.createElement('div');
  card.style.cssText =
    'background:#ffffff;border-radius:16px;max-width:440px;width:100%;padding:28px 24px;box-shadow:0 20px 50px rgba(0,0,0,0.25);text-align:center;';
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const render = ({ mode, title, subtitle, bookingId, orderId, paymentId, amountRupees, buttonText, onButtonClick }) => {
    const iconHtml =
      mode === 'success'
        ? '<div style="width:60px;height:60px;margin:0 auto 14px;border-radius:9999px;background:#dcfce7;color:#16a34a;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;">&#10003;</div>'
        : mode === 'error'
        ? '<div style="width:60px;height:60px;margin:0 auto 14px;border-radius:9999px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;">&#10005;</div>'
        : mode === 'pending'
        ? '<div style="width:60px;height:60px;margin:0 auto 14px;border-radius:9999px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;">&#9203;</div>'
        : '<div style="width:52px;height:52px;margin:0 auto 16px;border-radius:9999px;border:4px solid #cffafe;border-top-color:#00acc1;animation:xraiSpin 0.9s linear infinite;"></div><style>@keyframes xraiSpin{to{transform:rotate(360deg)}}</style>';

    const detailsRows = [
      bookingId ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Booking ID</span><strong>#${escapeHtml(bookingId)}</strong></div>` : '',
      amountRupees ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Amount</span><strong>&#8377;${escapeHtml(amountRupees)}</strong></div>` : '',
      orderId ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Order ID</span><span style="font-family:monospace;font-size:12px;">${escapeHtml(orderId)}</span></div>` : '',
      paymentId ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Payment ID</span><span style="font-family:monospace;font-size:12px;">${escapeHtml(paymentId)}</span></div>` : '',
    ]
      .filter(Boolean)
      .join('');

    card.innerHTML = `
      ${iconHtml}
      <h3 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#1e293b;">${escapeHtml(title)}</h3>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.5;">${escapeHtml(subtitle)}</p>
      ${detailsRows ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;margin-bottom:18px;font-size:13px;color:#334155;">${detailsRows}</div>` : ''}
      ${buttonText ? `<button id="xrai-rzp-action-btn" style="width:100%;padding:11px 16px;border:none;border-radius:10px;background:#00acc1;color:#fff;font-size:14px;font-weight:700;cursor:pointer;">${escapeHtml(buttonText)}</button>` : ''}
    `;

    if (buttonText && onButtonClick) {
      const btn = document.getElementById('xrai-rzp-action-btn');
      if (btn) btn.onclick = onButtonClick;
    }
  };

  return {
    render,
    close: () => overlay.remove(),
  };
}

export function notifyWalletUpdated(walletBalance) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('xrai-wallet-updated', {
      detail: { wallet_balance: walletBalance },
    })
  );
}

const buildRazorpayPrefill = (prefill = {}) => ({
  name: cleanPrefillText(prefill.name || sessionStorage.getItem('FullName')),
  contact: cleanPrefillContact(prefill.contact || sessionStorage.getItem('MobileNumber')),
  email: cleanPrefillEmail(prefill.email || sessionStorage.getItem('Email')),
});

const showPaymentFailedModal = ({ title, errMsg, bookingId, orderId, paymentId, amountRupees, onClose }) => {
  const failModal = createPaymentStatusOverlay();
  failModal.render({
    mode: 'error',
    title: title || 'Payment Failed',
    subtitle: errMsg || 'Payment failed. Please try again.',
    bookingId,
    orderId,
    paymentId,
    amountRupees,
    buttonText: 'Close',
    onButtonClick: () => {
      failModal.close();
      if (onClose) onClose(errMsg);
    },
  });
};

/**
 * Polls backend wallet balance endpoint until Razorpay recharge settles SUCCESS or FAILED.
 */
async function pollWalletRechargeUntilConfirmed(orderId, maxAttempts = 8, intervalMs = 1200) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const balRes = await axiosInstance.get(ENDPOINTS.WALLET_BALANCE);
      const data = balRes.data || {};
      const match = (data.recharges || []).find((r) => String(r.order_id) === String(orderId));
      const recStatus = String(match?.status || '').trim().toUpperCase();
      if (recStatus === 'SUCCESS') {
        return { confirmed: true, failed: false, data };
      }
      if (recStatus === 'FAILED' || recStatus === 'EXPIRED') {
        return { confirmed: false, failed: true, data, reason: match?.failure_reason };
      }
    } catch (_) {
      // Continue polling silently until timeout
    }
    if (attempt < maxAttempts - 1) {
      await wait(intervalMs);
    }
  }
  return { confirmed: false, failed: false, data: null };
}

/**
 * Polls backend booking payment status until Razorpay webhook settles payment_status='Paid'
 * (or 'Failed'), never trusting frontend checkout alone.
 */
async function pollBookingPaymentUntilConfirmed(bookingId, maxAttempts = 8, intervalMs = 1200) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const statusRes = await axiosInstance.get(ENDPOINTS.PAYMENT_BOOKING_STATUS(bookingId));
      const data = statusRes.data || {};
      const payStatus = String(data.payment_status || '').trim().toLowerCase();
      if (payStatus === 'paid') {
        return { confirmed: true, failed: false, data };
      }
      if (payStatus === 'failed') {
        return { confirmed: false, failed: true, data };
      }
    } catch (err) {
      // Continue polling silently until timeout
    }
    if (attempt < maxAttempts - 1) {
      await wait(intervalMs);
    }
  }
  return { confirmed: false, failed: false, data: null };
}

/**
 * Creates a backend Razorpay order for bookingId, opens Razorpay Checkout modal,
 * closes Razorpay immediately on callback, displays a live confirmation screen while
 * waiting for Razorpay webhook settlement, and invokes callbacks once confirmed.
 */
export async function openRazorpayBookingCheckout({
  bookingId,
  prefill = {},
  description = 'Diagnostic Service Booking',
  onSuccess,
  onPending,
  onDismiss,
  onError,
}) {
  try {
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      const msg = 'Unable to load Razorpay Checkout SDK. Please check your internet connection.';
      if (onError) onError(msg);
      return;
    }

    const orderRes = await axiosInstance.post(ENDPOINTS.PAYMENT_CREATE_ORDER, {
      booking_id: bookingId,
    });

    const orderData = orderRes.data || {};
    if (!orderData.order_id || !orderData.key) {
      const msg = orderData.Message || 'Failed to initialize Razorpay payment order.';
      if (onError) onError(msg);
      return;
    }

    let settled = false;
    let rzpInstance = null;

    const handlePaymentResultAsync = async (rzpResponse) => {
      // Close Razorpay Checkout popup immediately so the user sees our confirmation view
      try {
        if (rzpInstance && typeof rzpInstance.close === 'function') {
          rzpInstance.close();
        }
      } catch (_) {}

      const statusModal = createPaymentStatusOverlay();
      statusModal.render({
        mode: 'loading',
        title: 'Confirming Payment...',
        subtitle: 'Waiting for Razorpay bank confirmation. Please do not close or refresh.',
        bookingId,
        orderId: rzpResponse.razorpay_order_id,
        paymentId: rzpResponse.razorpay_payment_id,
        amountRupees: orderData.amount_rupees,
      });

      try {
        const verifyRes = await axiosInstance.post(ENDPOINTS.PAYMENT_VERIFY, {
          booking_id: bookingId,
          razorpay_order_id: rzpResponse.razorpay_order_id,
          razorpay_payment_id: rzpResponse.razorpay_payment_id,
          razorpay_signature: rzpResponse.razorpay_signature,
        });

        if (!(verifyRes.data?.Success === true)) {
          const msg = verifyRes.data?.Message || 'Payment signature verification failed.';
          statusModal.render({
            mode: 'error',
            title: 'Payment Verification Failed',
            subtitle: msg,
            bookingId,
            orderId: rzpResponse.razorpay_order_id,
            buttonText: 'Close',
            onButtonClick: () => {
              statusModal.close();
              if (onError) onError(msg);
            },
          });
          return;
        }

        const alreadyPaid = String(verifyRes.data?.payment_status || '').trim().toLowerCase() === 'paid';
        const finalResult = alreadyPaid
          ? { confirmed: true, failed: false, data: verifyRes.data }
          : await pollBookingPaymentUntilConfirmed(bookingId);

        if (finalResult.confirmed) {
          statusModal.render({
            mode: 'success',
            title: 'Booking & Payment Confirmed!',
            subtitle: 'Razorpay has confirmed your payment. Redirecting...',
            bookingId,
            orderId: rzpResponse.razorpay_order_id,
            paymentId: rzpResponse.razorpay_payment_id,
            amountRupees: orderData.amount_rupees,
            buttonText: 'Continue',
            onButtonClick: () => {
              statusModal.close();
              if (onSuccess) onSuccess(finalResult.data);
            },
          });
          setTimeout(() => {
            if (document.getElementById('xrai-razorpay-status-overlay')) {
              statusModal.close();
              if (onSuccess) onSuccess(finalResult.data);
            }
          }, 1800);
        } else if (finalResult.failed) {
          statusModal.render({
            mode: 'error',
            title: 'Payment Failed',
            subtitle: 'Razorpay reported this payment as failed. You can retry payment.',
            bookingId,
            orderId: rzpResponse.razorpay_order_id,
            buttonText: 'Close',
            onButtonClick: () => {
              statusModal.close();
              if (onError) onError('Payment failed according to Razorpay.');
            },
          });
        } else {
          statusModal.render({
            mode: 'pending',
            title: 'Payment Processing',
            subtitle: 'Razorpay confirmation is taking a bit longer. Your booking is saved and will mark Paid automatically once Razorpay webhook arrives.',
            bookingId,
            orderId: rzpResponse.razorpay_order_id,
            paymentId: rzpResponse.razorpay_payment_id,
            amountRupees: orderData.amount_rupees,
            buttonText: 'Go to Dashboard',
            onButtonClick: () => {
              statusModal.close();
              if (onPending) onPending(bookingId);
            },
          });
        }
      } catch (verifyErr) {
        const msg = verifyErr?.response?.data?.Message || 'Error verifying payment.';
        statusModal.render({
          mode: 'error',
          title: 'Verification Error',
          subtitle: msg,
          bookingId,
          orderId: rzpResponse.razorpay_order_id,
          buttonText: 'Close',
          onButtonClick: () => {
            statusModal.close();
            if (onError) onError(msg);
          },
        });
      }
    };

    const options = {
      key: orderData.key,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'XRAi Digital',
      description: `${description} #${bookingId}`,
      order_id: orderData.order_id,
      prefill: buildRazorpayPrefill(prefill),
      method: {
        card: true,
        netbanking: true,
        upi: true,
        wallet: true,
      },
      notes: {
        booking_id: String(bookingId),
      },
      theme: {
        color: '#00acc1',
      },
      handler: async function (rzpResponse) {
        settled = true;
        await handlePaymentResultAsync(rzpResponse);
      },
      modal: {
        ondismiss: () => {
          if (!settled && onDismiss) {
            onDismiss(bookingId);
          }
        },
      },
    };

    rzpInstance = new window.Razorpay(options);
    rzpInstance.on('payment.failed', async (failureResp) => {
      settled = true;
      try {
        if (typeof rzpInstance.close === 'function') rzpInstance.close();
      } catch (_) {}
      const errMsg =
        failureResp?.error?.description ||
        failureResp?.error?.reason ||
        'Payment failed. Please try again.';
      // Sync failed attempt with backend from Razorpay order API
      try {
        await axiosInstance.get(ENDPOINTS.PAYMENT_BOOKING_STATUS(bookingId));
      } catch (_) {}
      showPaymentFailedModal({
        title: 'Payment Failed',
        errMsg,
        bookingId,
        orderId: failureResp?.error?.metadata?.order_id || orderData.order_id,
        paymentId: failureResp?.error?.metadata?.payment_id,
        amountRupees: orderData.amount_rupees,
        onClose: onError,
      });
    });
    rzpInstance.open();
  } catch (err) {
    const msg =
      err?.response?.data?.Message ||
      err?.response?.data?.error ||
      'Unable to start online payment.';
    if (onError) onError(msg);
  }
}

/**
 * Creates a backend Razorpay recharge order, opens Razorpay Checkout,
 * verifies signature & capture status against backend/Razorpay API, and
 * emits xrai-wallet-updated so header & wallet views update in real time.
 */
export async function openRazorpayWalletRechargeCheckout({
  amountRupees,
  prefill = {},
  onSuccess,
  onPending,
  onDismiss,
  onError,
}) {
  try {
    const parsedAmount = Number(amountRupees);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      const msg = 'Please enter a valid recharge amount.';
      if (onError) onError(msg);
      return;
    }

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      const msg = 'Unable to load Razorpay Checkout SDK. Please check your internet connection.';
      if (onError) onError(msg);
      return;
    }

    const orderRes = await axiosInstance.post(ENDPOINTS.WALLET_CREATE_RECHARGE, {
      amount: parsedAmount,
    });
    const orderData = orderRes.data || {};
    if (!orderData.order_id || !orderData.key) {
      const msg = orderData.Message || 'Failed to initialize wallet recharge order.';
      if (onError) onError(msg);
      return;
    }

    let settled = false;
    let rzpInstance = null;

    const handleRechargeResultAsync = async (rzpResponse) => {
      try {
        if (rzpInstance && typeof rzpInstance.close === 'function') {
          rzpInstance.close();
        }
      } catch (_) {}

      const statusModal = createPaymentStatusOverlay();
      statusModal.render({
        mode: 'loading',
        title: 'Confirming Wallet Recharge...',
        subtitle: 'Verifying payment with Razorpay. Please do not close or refresh.',
        orderId: rzpResponse.razorpay_order_id,
        paymentId: rzpResponse.razorpay_payment_id,
        amountRupees: orderData.amount_rupees,
      });

      try {
        const verifyRes = await axiosInstance.post(ENDPOINTS.WALLET_VERIFY_RECHARGE, {
          razorpay_order_id: rzpResponse.razorpay_order_id,
          razorpay_payment_id: rzpResponse.razorpay_payment_id,
          razorpay_signature: rzpResponse.razorpay_signature,
        });

        if (!(verifyRes.data?.Success === true)) {
          const msg = verifyRes.data?.Message || 'Wallet recharge verification failed.';
          statusModal.render({
            mode: 'error',
            title: 'Verification Failed',
            subtitle: msg,
            orderId: rzpResponse.razorpay_order_id,
            buttonText: 'Close',
            onButtonClick: () => {
              statusModal.close();
              if (onError) onError(msg);
            },
          });
          return;
        }

        const alreadyCredited =
          verifyRes.data?.verified === true ||
          String(verifyRes.data?.status || '').trim().toUpperCase() === 'SUCCESS';
        const finalResult = alreadyCredited
          ? { confirmed: true, failed: false, data: verifyRes.data }
          : await pollWalletRechargeUntilConfirmed(rzpResponse.razorpay_order_id);

        if (finalResult.confirmed) {
          const newBal = finalResult.data?.wallet_balance;
          notifyWalletUpdated(newBal);
          statusModal.render({
            mode: 'success',
            title: 'Wallet Recharged!',
            subtitle:
              newBal !== undefined
                ? `Updated Wallet Balance: ₹${Number(newBal).toFixed(2)}`
                : 'Money added to your wallet.',
            orderId: rzpResponse.razorpay_order_id,
            paymentId: rzpResponse.razorpay_payment_id,
            amountRupees: orderData.amount_rupees,
            buttonText: 'Done',
            onButtonClick: () => {
              statusModal.close();
              if (onSuccess) onSuccess(finalResult.data);
            },
          });
          setTimeout(() => {
            if (document.getElementById('xrai-razorpay-status-overlay')) {
              statusModal.close();
              if (onSuccess) onSuccess(finalResult.data);
            }
          }, 1800);
        } else if (finalResult.failed) {
          notifyWalletUpdated();
          statusModal.render({
            mode: 'error',
            title: 'Recharge Failed',
            subtitle: finalResult.reason || 'Razorpay reported this recharge as failed.',
            orderId: rzpResponse.razorpay_order_id,
            buttonText: 'Close',
            onButtonClick: () => {
              statusModal.close();
              if (onError) onError(finalResult.reason || 'Wallet recharge failed.');
            },
          });
        } else {
          notifyWalletUpdated();
          statusModal.render({
            mode: 'pending',
            title: 'Recharge Processing',
            subtitle: 'Payment signature verified. Your wallet balance will update automatically once Razorpay confirms capture.',
            orderId: rzpResponse.razorpay_order_id,
            paymentId: rzpResponse.razorpay_payment_id,
            amountRupees: orderData.amount_rupees,
            buttonText: 'OK',
            onButtonClick: () => {
              statusModal.close();
              if (onPending) onPending(rzpResponse.razorpay_order_id);
            },
          });
        }
      } catch (verifyErr) {
        const msg = verifyErr?.response?.data?.Message || 'Error verifying wallet recharge.';
        statusModal.render({
          mode: 'error',
          title: 'Verification Error',
          subtitle: msg,
          orderId: rzpResponse.razorpay_order_id,
          buttonText: 'Close',
          onButtonClick: () => {
            statusModal.close();
            if (onError) onError(msg);
          },
        });
      }
    };

    const options = {
      key: orderData.key,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'XRAi Digital',
      description: `Wallet Recharge (₹${orderData.amount_rupees})`,
      order_id: orderData.order_id,
      prefill: buildRazorpayPrefill(prefill),
      method: {
        card: true,
        netbanking: true,
        upi: true,
        wallet: true,
      },
      notes: {
        purpose: 'RECHARGE',
        recharge_id: String(orderData.recharge_id || ''),
      },
      theme: {
        color: '#00acc1',
      },
      handler: async function (rzpResponse) {
        settled = true;
        await handleRechargeResultAsync(rzpResponse);
      },
      modal: {
        ondismiss: () => {
          if (!settled && onDismiss) {
            onDismiss(orderData.order_id);
          }
        },
      },
    };

    rzpInstance = new window.Razorpay(options);
    rzpInstance.on('payment.failed', async (failureResp) => {
      settled = true;
      try {
        if (typeof rzpInstance.close === 'function') rzpInstance.close();
      } catch (_) {}
      const errMsg =
        failureResp?.error?.description ||
        failureResp?.error?.reason ||
        'Wallet recharge failed. Please try again.';
      try {
        await axiosInstance.get(ENDPOINTS.WALLET_BALANCE);
      } catch (_) {}
      notifyWalletUpdated();
      showPaymentFailedModal({
        title: 'Recharge Failed',
        errMsg,
        orderId: failureResp?.error?.metadata?.order_id || orderData.order_id,
        paymentId: failureResp?.error?.metadata?.payment_id,
        amountRupees: orderData.amount_rupees,
        onClose: onError,
      });
    });
    rzpInstance.open();
  } catch (err) {
    const msg =
      err?.response?.data?.Message ||
      err?.response?.data?.error ||
      'Unable to start wallet recharge.';
    if (onError) onError(msg);
  }
}
