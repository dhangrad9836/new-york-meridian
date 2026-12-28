/* The New York Meridian — live weather page (National Weather Service) */
(function () {
  'use strict';

  var app = document.getElementById('weather-app');
  var statusEl = document.getElementById('weather-status');
  var dataEl = document.getElementById('weather-data');
  if (!app || !dataEl) return;

  var fallback = {};
  try { fallback = JSON.parse(dataEl.textContent || '{}'); } catch (e) { fallback = {}; }

  var FORECAST_URL = 'https://api.weather.gov/gridpoints/OKX/33,42/forecast';
  var ALERTS_URL = 'https://api.weather.gov/alerts/active?point=40.7128,-74.0060';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' }).format(d);
  }
  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(d);
  }
  function fetchJson(url) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 9000);
    return fetch(url, { signal: controller.signal, headers: { Accept: 'application/geo+json, application/json' } })
      .then(function (res) {
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch(function (err) { clearTimeout(timer); throw err; });
  }
  function iconFor(shortForecast) {
    var f = String(shortForecast || '');
    if (/rain|showers|storm/i.test(f)) return '☂';
    if (/sun|clear|fair/i.test(f)) return '☼';
    if (/snow|sleet|ice/i.test(f)) return '❄';
    if (/wind/i.test(f)) return '≋';
    return '☁';
  }
  function truncate(text, max) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    var cut = clean.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    return cut.slice(0, sp > 80 ? sp : max).replace(/[,;:.\s]+$/, '') + '…';
  }

  function markup(data, note) {
    var c = data.current || {};
    var periods = data.periods || [];
    var alerts = data.alerts || [];
    var source = data.source || 'National Weather Service';
    var updated = data.updatedAt ? fmtDate(data.updatedAt) + ' at ' + fmtTime(data.updatedAt) + ' ET' : '';
    return '<section class="weather-current">' +
      '<div class="weather-now">' +
        '<span class="section-eyebrow">Right now</span>' +
        '<div class="weather-now-temp">' + esc(c.temperature) + '<span>°F</span></div>' +
        '<p class="weather-now-forecast">' + esc(c.shortForecast || '') + '</p>' +
        '<p class="weather-now-wind">' + esc(c.windSpeed || '') + '</p>' +
      '</div>' +
      '<div class="weather-now-detail">' +
        '<h2>Forecast detail</h2>' +
        '<p>' + esc(note || c.detail || '') + '</p>' +
        '<span class="weather-updated">' + (updated ? 'Updated ' + esc(updated) + ' · ' : '') + esc(source) + '</span>' +
      '</div>' +
    '</section>' +
    (alerts.length ? '<section class="weather-alerts"><h2>Active alerts</h2><div class="weather-alert-grid">' +
      alerts.map(function (a) {
        return '<article class="weather-alert">' +
          '<span class="alert-pill">' + esc(a.event || 'Alert') + '</span>' +
          '<h3>' + esc(a.headline || a.event || '') + '</h3>' +
          '<p>' + esc(truncate(a.description || '', 420)) + '</p>' +
        '</article>';
      }).join('') + '</div></section>' : '') +
    '<section class="weather-forecast"><h2>7-day outlook</h2><div class="weather-periods">' +
      periods.map(function (p) {
        return '<article class="weather-period' + (p.isDaytime ? '' : ' is-night') + '">' +
          '<span class="weather-period-name">' + esc(p.name || '') + '</span>' +
          '<span class="weather-period-temp">' + esc(p.temperature) + '°</span>' +
          '<span class="weather-period-icon" aria-hidden="true">' + iconFor(p.shortForecast) + '</span>' +
          '<strong>' + esc(p.shortForecast || '') + '</strong>' +
          '<span class="weather-period-wind">' + esc((p.windDirection || '') + ' ' + (p.windSpeed || '')) + '</span>' +
          '<p>' + esc(p.detailedForecast || '') + '</p>' +
        '</article>';
      }).join('') + '</div></section>';
  }

  function setStatus(text) { if (statusEl) statusEl.textContent = text; }

  function normalizeAlerts(features) {
    var seen = {};
    var out = [];
    (features || []).forEach(function (f) {
      var p = f && f.properties;
      if (!p || !p.event) return;
      var key = p.event + '|' + (p.onset || '');
      if (seen[key]) return;
      seen[key] = true;
      out.push({
        event: p.event,
        severity: p.severity,
        urgency: p.urgency,
        headline: p.headline || p.event,
        description: p.description || p.instruction || '',
        onset: p.onset,
        expires: p.expires
      });
    });
    return out.slice(0, 5);
  }

  function liveFallbackNote() {
    if (!fallback.updatedAt) return 'Showing the last saved forecast.';
    return 'Live weather data could not be loaded. Showing the last saved forecast from ' + fmtDate(fallback.updatedAt) + ' at ' + fmtTime(fallback.updatedAt) + ' ET.';
  }

  setStatus('Trying to load live conditions from the National Weather Service…');

  Promise.allSettled([fetchJson(FORECAST_URL), fetchJson(ALERTS_URL)]).then(function (results) {
    var forecastRes = results[0];
    var alertsRes = results[1];
    if (forecastRes.status !== 'fulfilled' || !forecastRes.value || !forecastRes.value.properties) {
      app.innerHTML = markup(fallback, fallback.current && fallback.current.detail);
      setStatus(liveFallbackNote());
      return;
    }
    var props = forecastRes.value.properties;
    var periods = (props.periods || []).slice(0, 7).map(function (p) {
      return {
        name: p.name, temperature: p.temperature, windSpeed: p.windSpeed, windDirection: p.windDirection,
        shortForecast: p.shortForecast, detailedForecast: p.detailedForecast, isDaytime: p.isDaytime
      };
    });
    if (!periods.length) {
      app.innerHTML = markup(fallback, fallback.current && fallback.current.detail);
      setStatus(liveFallbackNote());
      return;
    }
    var first = periods[0];
    var alerts = [];
    var alertsOk = alertsRes.status === 'fulfilled' && alertsRes.value && Array.isArray(alertsRes.value.features);
    if (alertsOk) alerts = normalizeAlerts(alertsRes.value.features);
    else if (Array.isArray(fallback.alerts)) alerts = fallback.alerts;

    var live = {
      source: 'National Weather Service',
      updatedAt: props.updated || new Date().toISOString(),
      current: {
        temperature: first.temperature,
        shortForecast: first.shortForecast,
        windSpeed: (first.windDirection ? first.windDirection + ' wind ' : '') + first.windSpeed,
        detail: first.detailedForecast
      },
      periods: periods,
      alerts: alerts
    };
    app.innerHTML = markup(live);
    var stamp = fmtDate(live.updatedAt) + ' at ' + fmtTime(live.updatedAt) + ' ET';
    if (alertsOk) setStatus('Live forecast loaded from the National Weather Service · Updated ' + stamp);
    else setStatus('Live forecast loaded · Updated ' + stamp + ' · Alerts could not be refreshed; showing the last saved alerts.');
  }).catch(function () {
    app.innerHTML = markup(fallback, fallback.current && fallback.current.detail);
    setStatus(liveFallbackNote());
  });
})();
