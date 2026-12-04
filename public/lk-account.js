/**
 * Optional Liquid Kourage sign-in.
 * Does nothing unless window.LK_ACCOUNTS_URL or <meta name="lk-accounts-url"> is set.
 * Never submits a game join. Fills an empty name field, or fills one when the player asks.
 */
(function () {
  var SLOT_ID = 'lk-account-slot';
  var user = null;
  var readyPromise = null;
  var listeners = [];

  function accountsUrl() {
    var fromWindow = typeof window.LK_ACCOUNTS_URL === 'string' ? window.LK_ACCOUNTS_URL.trim() : '';
    if (fromWindow) return fromWindow.replace(/\/$/, '');
    var meta = document.querySelector('meta[name="lk-accounts-url"]');
    var fromMeta = meta ? String(meta.getAttribute('content') || '').trim() : '';
    return fromMeta.replace(/\/$/, '');
  }

  function useApiProxy() {
    return window.LK_USE_API_PROXY === true;
  }

  function isConfigured() {
    return Boolean(useApiProxy() || accountsUrl());
  }

  function emit() {
    var event;
    try {
      event = new CustomEvent('lk-account-change', { detail: user });
    } catch (err) {
      return;
    }
    window.dispatchEvent(event);
    listeners.forEach(function (fn) {
      try { fn(user); } catch (err) { /* a game hook must not break sign-in */ }
    });
  }

  function api(path, options) {
    var base = useApiProxy() ? '/api/lk' : accountsUrl();
    if (!base) return Promise.reject(new Error('Accounts are not configured'));
    return fetch(base + path, Object.assign({
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    }, options || {}));
  }

  function readUser(response) {
    return response.json().catch(function () { return {}; }).then(function (body) {
      if (!response.ok) {
        var message = (body && body.message) || 'Could not sign in';
        throw new Error(message);
      }
      user = body && body.user ? body.user : null;
      emit();
      render();
      applyName(false);
      return user;
    });
  }

  function applyName(force) {
    if (!user || !user.displayName) return;
    var slot = document.getElementById(SLOT_ID);
    if (!slot) return;
    var name = String(user.displayName).trim();
    if (!name) return;
    var nameSel = slot.getAttribute('data-lk-name-field');
    if (nameSel) {
      var field = document.querySelector(nameSel);
      if (field && (force || !String(field.value || '').trim())) {
        var max = Number(field.getAttribute('maxlength')) || name.length;
        field.value = name.slice(0, max);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    var firstSel = slot.getAttribute('data-lk-first-name');
    var initialSel = slot.getAttribute('data-lk-last-initial');
    if (firstSel) {
      var first = document.querySelector(firstSel);
      var initial = initialSel ? document.querySelector(initialSel) : null;
      var firstEmpty = !first || !String(first.value || '').trim();
      var initialEmpty = !initial || !String(initial.value || '').trim();
      if (force || (firstEmpty && initialEmpty)) {
        var parts = name.split(/\s+/).filter(Boolean);
        if (first && parts[0]) {
          first.value = parts[0];
          first.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (initial && parts.length > 1) {
          var letter = parts[parts.length - 1].replace(/[^a-z]/gi, '').charAt(0).toUpperCase();
          if (letter) {
            initial.value = letter;
            initial.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
      }
    }
  }

  function ensureStyles() {
    if (document.body && document.body.classList.contains('player-app')) return;
    if (document.getElementById('lk-account-styles')) return;
    var style = document.createElement('style');
    style.id = 'lk-account-styles';
    style.textContent = [
      '#lk-account-slot { margin: 0 0 12px; color: #f8fafc; font: 16px/1.4 system-ui, sans-serif; }',
      '#lk-account-slot[hidden] { display: none !important; }',
      '#lk-account-slot button, #lk-account-slot input { font: inherit; min-height: 44px; }',
      '#lk-account-slot button { border: 0; border-radius: 999px; padding: 10px 14px; background: #0f172a; color: #fff; }',
      '#lk-account-slot input { width: 100%; box-sizing: border-box; margin-top: 6px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.35); background: rgba(0,0,0,.35); color: #fff; }',
      '#lk-account-slot .lk-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }',
      '#lk-account-slot .lk-note { margin: 0 0 8px; }',
      '#lk-account-slot .lk-error { color: #fecaca; margin: 8px 0 0; }',
    ].join('');
    document.head.appendChild(style);
  }

  function field(label, type, name, value) {
    return '<label>' + label + '<input name="' + name + '" type="' + type + '" autocomplete="' +
      (type === 'email' ? 'email' : type === 'password' ? (name === 'newPassword' ? 'new-password' : 'current-password') : 'nickname') +
      '" value="' + (value || '') + '" required></label>';
  }

  function render() {
    var slot = document.getElementById(SLOT_ID);
    if (!slot) return;
    if (!isConfigured()) {
      slot.hidden = true;
      slot.innerHTML = '';
      return;
    }
    ensureStyles();
    slot.hidden = false;
    if (user) {
      var canUseName = slot.getAttribute('data-lk-name-field') || slot.getAttribute('data-lk-first-name');
      slot.innerHTML =
        '<form data-lk-form="name">' +
        '<label>Your name<input name="displayName" maxlength="80" required value="' + escapeHtml(user.displayName) + '"></label>' +
        '<p class="lk-error" data-lk-error hidden></p>' +
        '<div class="lk-row">' +
        '<button type="submit">Save name</button>' +
        (canUseName ? '<button type="button" data-lk-action="use">Use this name</button>' : '') +
        '<button type="button" data-lk-action="password">Change password</button>' +
        '<button type="button" data-lk-action="out">Sign out</button>' +
        '</div></form>';
      return;
    }
    slot.innerHTML =
      '<div class="lk-row"><button type="button" data-lk-action="open">Sign in to Liquid Kourage</button></div>';
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function showForm(mode) {
    var slot = document.getElementById(SLOT_ID);
    if (!slot) return;
    slot.hidden = false;
    slot.innerHTML =
      '<form data-lk-form="' + mode + '">' +
      (mode === 'forgot'
        ? field('Email', 'email', 'email')
        : mode === 'password'
          ? field('Current password', 'password', 'currentPassword') + field('New password', 'password', 'newPassword')
          : field('Email', 'email', 'email') + field('Password', 'password', 'password') +
            (mode === 'signup' ? field('Name', 'text', 'displayName') : '')) +
      '<p class="lk-error" data-lk-error hidden></p>' +
      '<div class="lk-row">' +
      '<button type="submit">' +
      (mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Email reset link' : mode === 'password' ? 'Update password' : 'Sign in') +
      '</button>' +
      (mode === 'login'
        ? '<button type="button" data-lk-action="forgot">Forgot password?</button>'
        : '') +
      (mode === 'login' || mode === 'signup'
        ? '<button type="button" data-lk-action="' + (mode === 'signup' ? 'open' : 'signup') + '">' +
          (mode === 'signup' ? 'Have an account?' : 'Create account') + '</button>'
        : '') +
      '<button type="button" data-lk-action="close">Cancel</button>' +
      '</div></form>';
  }

  function setBusy(form, busy) {
    Array.prototype.forEach.call(form.querySelectorAll('button'), function (button) {
      button.disabled = busy;
    });
  }

  async function refresh() {
    if (!isConfigured()) {
      user = null;
      render();
      return null;
    }
    try {
      var response = await api('/v1/me', { method: 'GET' });
      var body = await response.json().catch(function () { return {}; });
      user = response.ok && body.user ? body.user : null;
    } catch (err) {
      user = null;
    }
    emit();
    render();
    applyName(false);
    return user;
  }

  function start() {
    var slot = document.getElementById(SLOT_ID);
    if (slot && !slot.dataset.lkBound) {
      slot.dataset.lkBound = '1';
      slot.addEventListener('click', function (event) {
        var button = event.target.closest('[data-lk-action]');
        if (!button) return;
        var action = button.getAttribute('data-lk-action');
        if (action === 'open') showForm('login');
        if (action === 'signup') showForm('signup');
        if (action === 'forgot') showForm('forgot');
        if (action === 'password') showForm('password');
        if (action === 'close') render();
        if (action === 'use') applyName(true);
        if (action === 'out') {
          api('/v1/logout', { method: 'POST' }).catch(function () {}).then(function () {
            user = null;
            emit();
            render();
          });
        }
      });
      slot.addEventListener('submit', function (event) {
        var form = event.target;
        if (!form || !form.getAttribute('data-lk-form')) return;
        event.preventDefault();
        var mode = form.getAttribute('data-lk-form');
        var data = new FormData(form);
        var body = {
          email: String(data.get('email') || ''),
          password: String(data.get('password') || ''),
        };
        var path = '/v1/login';
        var method = 'POST';
        if (mode === 'name') {
          path = '/v1/me';
          method = 'PATCH';
          body = { displayName: String(data.get('displayName') || '') };
        } else if (mode === 'signup') {
          body.displayName = String(data.get('displayName') || '');
          path = '/v1/register';
        } else if (mode === 'forgot') {
          path = '/v1/password/forgot';
          body = { email: body.email };
        } else if (mode === 'password') {
          path = '/v1/password/change';
          body = {
            currentPassword: String(data.get('currentPassword') || ''),
            newPassword: String(data.get('newPassword') || ''),
          };
        }
        setBusy(form, true);
        api(path, {
          method: method,
          body: JSON.stringify(body),
        }).then(function (response) {
          if (mode === 'forgot' || mode === 'password') {
            return response.json().then(function (payload) {
              if (!response.ok) throw new Error(payload.message || 'Could not update the password');
              var note = form.querySelector('[data-lk-error]');
              if (note) {
                note.hidden = false;
                note.className = 'lk-note';
                note.textContent = payload.message || 'Done.';
              }
              setBusy(form, false);
            });
          }
          return readUser(response);
        }).catch(function (err) {
          var note = form.querySelector('[data-lk-error]');
          if (note) {
            note.hidden = false;
            note.textContent = err && err.message ? err.message : 'Could not sign in';
          }
          setBusy(form, false);
        });
      });
    }
    readyPromise = refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.LiquidKourageAccount = {
    ready: function () {
      return readyPromise || refresh();
    },
    current: function () { return user; },
    onChange: function (fn) { listeners.push(fn); },
    useName: function () { applyName(true); },
    updateProfile: function (patch) {
      return api('/v1/me', { method: 'PATCH', body: JSON.stringify(patch || {}) }).then(readUser);
    },
  };
})();
