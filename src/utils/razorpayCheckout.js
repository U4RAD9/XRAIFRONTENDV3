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

/**
 * Polls backend booking payment status until Razorpay webhook settles payment_status='Paid'
 * (or 'Failed'), never trusting frontend checkout alone.
 */
async function pollBookingPaymentUntilConfirmed(bookingId, maxAttempts = 12, intervalMs = 2000) {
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
 * checks UX signature, and then waits for Razorpay webhook confirmation on backend.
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

    const options = {
      key: orderData.key,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'XRAi Digital',
      description: `${description} #${bookingId}`,
      order_id: orderData.order_id,
      prefill: {
        name: prefill.name || sessionStorage.getItem('FullName') || '',
        contact: prefill.contact || sessionStorage.getItem('MobileNumber') || '',
        email: prefill.email || sessionStorage.getItem('Email') || '',
      },
      notes: {
        booking_id: String(bookingId),
      },
      theme: {
        color: '#00acc1',
      },
      handler: async (rzpResponse) => {
        try {
          const verifyRes = await axiosInstance.post(ENDPOINTS.PAYMENT_VERIFY, {
            booking_id: bookingId,
            razorpay_order_id: rzpResponse.razorpay_order_id,
            razorpay_payment_id: rzpResponse.razorpay_payment_id,
            razorpay_signature: rzpResponse.razorpay_signature,
          });
          if (!(verifyRes.data?.Success === true)) {
            const msg = verifyRes.data?.Message || 'Payment signature verification failed.';
            if (onError) onError(msg);
            return;
          }

          // If webhook already arrived before /verify finished
          if (String(verifyRes.data?.payment_status || '').trim().toLowerCase() === 'paid') {
            settled = true;
            if (onSuccess) onSuccess(verifyRes.data);
            return;
          }

          // Otherwise wait for Razorpay webhook confirmation via backend status polling
          const pollResult = await pollBookingPaymentUntilConfirmed(bookingId);
          settled = true;
          if (pollResult.confirmed) {
            if (onSuccess) onSuccess(pollResult.data);
          } else if (pollResult.failed) {
            if (onError) onError('Payment failed according to Razorpay.');
          } else if (onPending) {
            onPending(bookingId);
          } else if (onError) {
            onError(
              `Payment is awaiting Razorpay confirmation for Booking #${bookingId}. Status will turn Paid automatically once Razorpay webhook arrives.`
            );
          }
        } catch (verifyErr) {
          const msg = verifyErr?.response?.data?.Message || 'Error verifying payment.';
          if (onError) onError(msg);
        }
      },
      modal: {
        ondismiss: () => {
          if (!settled && onDismiss) {
            onDismiss(bookingId);
          }
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (failureResp) => {
      settled = true;
      const errMsg =
        failureResp?.error?.description ||
        failureResp?.error?.reason ||
        'Payment failed. Please try again.';
      if (onError) onError(errMsg);
    });
    rzp.open();
  } catch (err) {
    const msg =
      err?.response?.data?.Message ||
      err?.response?.data?.error ||
      'Unable to start online payment.';
    if (onError) onError(msg);
  }
}
