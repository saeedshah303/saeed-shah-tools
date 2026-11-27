import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, Upload, Trash2, MapPin } from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { useApp } from '../../context/AppContext';
import { copyToClipboard, downloadDataUrl, downloadText, readFileAsDataURL, loadImageElement, formatBytes } from '../../utils/fileHelpers';

type QrMode = 'text' | 'url' | 'wifi' | 'vcard' | 'email' | 'phone' | 'whatsapp' | 'sms' | 'location' | 'image';

function mapToolIdToMode(toolId: string): QrMode {
  switch (toolId) {
    case 'qr-url':
      return 'url';
    case 'qr-wifi':
      return 'wifi';
    case 'qr-vcard':
      return 'vcard';
    case 'qr-email':
      return 'email';
    case 'qr-phone':
      return 'phone';
    case 'qr-whatsapp':
    case 'wa-qr':
      return 'whatsapp';
    case 'qr-sms':
      return 'sms';
    case 'qr-location':
      return 'location';
    case 'qr-image':
    case 'img-to-qr':
      return 'image';
    default:
      return 'text';
  }
}

const QR_MODES: { id: QrMode; label: string }[] = [
  { id: 'text', label: 'Text' },
  { id: 'url', label: 'Website URL' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'vcard', label: 'vCard' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'sms', label: 'SMS' },
  { id: 'location', label: 'Location' },
  { id: 'image', label: 'Image to QR' },
];

export function QrTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();
  const [mode, setMode] = useState<QrMode>(() => mapToolIdToMode(tool.id));

  useEffect(() => {
    setMode(mapToolIdToMode(tool.id));
  }, [tool.id]);

  // Payload states
  const [plainText, setPlainText] = useState('Welcome to Saeed Shah Tools — Smart Tools. Simple Solutions.');
  const [urlValue, setUrlValue] = useState('https://saeedshah.dev');
  const [wifiSsid, setWifiSsid] = useState('SaeedShah_WiFi');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);

  const [vcName, setVcName] = useState('Saeed Shah');
  const [vcOrg, setVcOrg] = useState('Saeed Shah Tools');
  const [vcTitle, setVcTitle] = useState('Creator & Developer');
  const [vcPhone, setVcPhone] = useState('+923000000000');
  const [vcEmail, setVcEmail] = useState('saeedshah303@gmail.com');
  const [vcUrl, setVcUrl] = useState('https://saeedshah.dev');
  const [vcAddress, setVcAddress] = useState('');

  const [emailTo, setEmailTo] = useState('saeedshah303@gmail.com');
  const [emailSubject, setEmailSubject] = useState('Inquiry via Saeed Shah Tools');
  const [emailBody, setEmailBody] = useState('');

  const [phoneNum, setPhoneNum] = useState('+923000000000');
  const [waCode, setWaCode] = useState('92');
  const [waPhone, setWaPhone] = useState('3000000000');
  const [waText, setWaText] = useState('Hello! I scanned your WhatsApp QR code.');

  const [smsPhone, setSmsPhone] = useState('+923000000000');
  const [smsBody, setSmsBody] = useState('');

  const [lat, setLat] = useState('33.6844');
  const [lng, setLng] = useState('73.0479');
  const [locFormat, setLocFormat] = useState<'geo' | 'maps'>('maps');

  const [imageDataPayload, setImageDataPayload] = useState('');
  const [imageInfo, setImageInfo] = useState<string>('');
  const [imageCompressDim, setImageCompressDim] = useState(40);
  const [imageCompressQuality, setImageCompressQuality] = useState(0.45);
  const [rawImageSrc, setRawImageSrc] = useState('');

  // Style options
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [qrSize, setQrSize] = useState(320);
  const [margin, setMargin] = useState(2);
  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [logoSrc, setLogoSrc] = useState<string>('');
  const [logoScale, setLogoScale] = useState(22);

  const [qrError, setQrError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const encodeCompressedImageForQr = useCallback(
    async (src: string, dim: number, quality: number) => {
      try {
        const img = await loadImageElement(src);
        const ratio = Math.min(dim / img.width, dim / img.height, 1);
        const w = Math.max(8, Math.round(img.width * ratio));
        const h = Math.max(8, Math.round(img.height * ratio));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        let dataUrl = c.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = c.toDataURL('image/jpeg', quality);
        }
        setImageDataPayload(dataUrl);
        setImageInfo(`${w}×${h}px · ${formatBytes(dataUrl.length)} payload (${dataUrl.length} / 2,953 byte QR limit)`);
      } catch {
        notify('Could not process the uploaded image for QR encoding.', 'error');
      }
    },
    [notify]
  );

  useEffect(() => {
    if (rawImageSrc && mode === 'image') {
      encodeCompressedImageForQr(rawImageSrc, imageCompressDim, imageCompressQuality);
    }
  }, [rawImageSrc, imageCompressDim, imageCompressQuality, mode, encodeCompressedImageForQr]);

  const buildPayload = useCallback((): string => {
    switch (mode) {
      case 'text':
        return plainText;
      case 'url': {
        const trimmed = urlValue.trim();
        if (!trimmed) return '';
        return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      }
      case 'wifi': {
        const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
        return `WIFI:T:${wifiEnc};S:${esc(wifiSsid)};P:${wifiEnc === 'nopass' ? '' : esc(wifiPass)};H:${wifiHidden ? 'true' : 'false'};;`;
      }
      case 'vcard': {
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${vcName}`,
          vcOrg ? `ORG:${vcOrg}` : '',
          vcTitle ? `TITLE:${vcTitle}` : '',
          vcPhone ? `TEL;TYPE=CELL:${vcPhone}` : '',
          vcEmail ? `EMAIL:${vcEmail}` : '',
          vcUrl ? `URL:${vcUrl}` : '',
          vcAddress ? `ADR:;;${vcAddress};;;;` : '',
          'END:VCARD',
        ]
          .filter(Boolean)
          .join('\n');
      }
      case 'email': {
        const params = new URLSearchParams();
        if (emailSubject) params.set('subject', emailSubject);
        if (emailBody) params.set('body', emailBody);
        const q = params.toString();
        return `mailto:${emailTo.trim()}${q ? `?${q}` : ''}`;
      }
      case 'phone':
        return `tel:${phoneNum.replace(/\s+/g, '')}`;
      case 'whatsapp': {
        const cleanNum = `${waCode}${waPhone}`.replace(/\D/g, '');
        const msg = waText.trim() ? `?text=${encodeURIComponent(waText.trim())}` : '';
        return `https://wa.me/${cleanNum}${msg}`;
      }
      case 'sms':
        return `SMSTO:${smsPhone.replace(/\s+/g, '')}:${smsBody}`;
      case 'location':
        return locFormat === 'maps'
          ? `https://maps.google.com/?q=${lat.trim()},${lng.trim()}`
          : `geo:${lat.trim()},${lng.trim()}`;
      case 'image':
        return imageDataPayload;
    }
  }, [
    mode,
    plainText,
    urlValue,
    wifiEnc,
    wifiSsid,
    wifiPass,
    wifiHidden,
    vcName,
    vcOrg,
    vcTitle,
    vcPhone,
    vcEmail,
    vcUrl,
    vcAddress,
    emailTo,
    emailSubject,
    emailBody,
    phoneNum,
    waCode,
    waPhone,
    waText,
    smsPhone,
    smsBody,
    locFormat,
    lat,
    lng,
    imageDataPayload,
  ]);

  const payload = buildPayload();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!payload) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setQrError('Enter content on the left to generate a QR code.');
      return;
    }

    const effectiveEcc = logoSrc ? 'H' : ecc;
    let cancelled = false;

    QRCode.toCanvas(
      canvas,
      payload,
      {
        width: qrSize,
        margin,
        errorCorrectionLevel: effectiveEcc,
        color: {
          dark: fgColor,
          light: bgColor,
        },
      },
      async (err) => {
        if (cancelled) return;
        if (err) {
          setQrError(
            mode === 'image'
              ? 'Image payload exceeds standard QR code capacity (~2.9 KB). Lower resolution/quality sliders or use a shorter image URL.'
              : 'Content exceeds QR code capacity or contains invalid format.'
          );
          return;
        }
        setQrError('');

        if (logoSrc) {
          try {
            const logoImg = await loadImageElement(logoSrc);
            if (cancelled) return;
            const logoPx = Math.round((qrSize * logoScale) / 100);
            const pad = Math.max(4, Math.round(logoPx * 0.14));
            const box = logoPx + pad * 2;
            const x = Math.round((qrSize - box) / 2);
            const y = Math.round((qrSize - box) / 2);

            ctx.fillStyle = bgColor;
            ctx.beginPath();
            ctx.roundRect(x, y, box, box, 8);
            ctx.fill();

            ctx.drawImage(logoImg, x + pad, y + pad, logoPx, logoPx);
          } catch {
            // Keep QR without logo if logo decode fails
          }
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [payload, qrSize, margin, ecc, fgColor, bgColor, logoSrc, logoScale, mode]);

  const handleDownloadRaster = (format: 'png' | 'jpg') => {
    const canvas = canvasRef.current;
    if (!canvas || qrError || !payload) {
      notify('Nothing valid to download yet.', 'error');
      return;
    }
    if (format === 'png') {
      downloadDataUrl(canvas.toDataURL('image/png'), `saeed-shah-qr-${mode}.png`);
    } else {
      const jpgCanvas = document.createElement('canvas');
      jpgCanvas.width = canvas.width;
      jpgCanvas.height = canvas.height;
      const ctx = jpgCanvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
      ctx.drawImage(canvas, 0, 0);
      downloadDataUrl(jpgCanvas.toDataURL('image/jpeg', 0.95), `saeed-shah-qr-${mode}.jpg`);
    }
    notify(`QR code downloaded as ${format.toUpperCase()}`, 'success');
  };

  const handleDownloadSvg = async () => {
    if (!payload || qrError) {
      notify('Nothing valid to download yet.', 'error');
      return;
    }
    try {
      const effectiveEcc = logoSrc ? 'H' : ecc;
      let svg = await QRCode.toString(payload, {
        type: 'svg',
        width: qrSize,
        margin,
        errorCorrectionLevel: effectiveEcc,
        color: { dark: fgColor, light: bgColor },
      });
      if (logoSrc) {
        const logoPx = Math.round((qrSize * logoScale) / 100);
        const pad = Math.max(4, Math.round(logoPx * 0.14));
        const box = logoPx + pad * 2;
        const x = Math.round((qrSize - box) / 2);
        const y = Math.round((qrSize - box) / 2);
        const overlay = `<rect x="${x}" y="${y}" width="${box}" height="${box}" rx="8" fill="${bgColor}"/><image href="${logoSrc}" x="${x + pad}" y="${y + pad}" width="${logoPx}" height="${logoPx}" preserveAspectRatio="xMidYMid slice"/>`;
        svg = svg.replace('</svg>', `${overlay}</svg>`);
      }
      downloadText(svg, `saeed-shah-qr-${mode}.svg`, 'image/svg+xml;charset=utf-8');
      notify('QR code downloaded as SVG', 'success');
    } catch {
      notify('Could not export SVG QR code.', 'error');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataURL(file);
    setLogoSrc(dataUrl);
    setEcc('H');
    notify('Logo added inside QR code (Error Correction set to High)', 'success');
  };

  const handleImagePayloadUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataURL(file);
    setRawImageSrc(dataUrl);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        notify('Coordinates updated from device location.', 'success');
      },
      () => notify('Unable to access device location.', 'error')
    );
  };

  const handleReset = () => {
    setFgColor('#0F172A');
    setBgColor('#FFFFFF');
    setQrSize(320);
    setMargin(2);
    setEcc('M');
    setLogoSrc('');
    setPlainText('');
    setUrlValue('https://');
    setRawImageSrc('');
    setImageDataPayload('');
    setImageInfo('');
    notify('QR settings reset', 'info');
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <ToolShell tool={tool} onReset={handleReset}>
      {/* Mode Switcher */}
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800/70">
        {QR_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === m.id
                ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Content & Customization */}
        <div className="space-y-6 lg:col-span-7">
          {mode === 'text' && (
            <div>
              <label className={labelCls}>Text Content</label>
              <textarea
                rows={4}
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                placeholder="Type or paste any text..."
                className={inputCls}
              />
            </div>
          )}

          {mode === 'url' && (
            <div>
              <label className={labelCls}>Website URL</label>
              <input
                type="url"
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                placeholder="https://example.com"
                className={inputCls}
              />
            </div>
          )}

          {mode === 'wifi' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Network Name (SSID)</label>
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Security Type</label>
                <select
                  value={wifiEnc}
                  onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className={inputCls}
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">None (Open Network)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input
                  type="text"
                  disabled={wifiEnc === 'nopass'}
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  placeholder={wifiEnc === 'nopass' ? 'No password required' : 'Enter Wi-Fi password'}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={wifiHidden}
                  onChange={(e) => setWifiHidden(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Hidden SSID network
              </label>
            </div>
          )}

          {mode === 'vcard' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Full Name</label>
                <input type="text" value={vcName} onChange={(e) => setVcName(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input type="tel" value={vcPhone} onChange={(e) => setVcPhone(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Email Address</label>
                <input type="email" value={vcEmail} onChange={(e) => setVcEmail(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Organization / Company</label>
                <input type="text" value={vcOrg} onChange={(e) => setVcOrg(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Job Title</label>
                <input type="text" value={vcTitle} onChange={(e) => setVcTitle(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Website</label>
                <input type="url" value={vcUrl} onChange={(e) => setVcUrl(e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address</label>
                <input
                  type="text"
                  value={vcAddress}
                  onChange={(e) => setVcAddress(e.target.value)}
                  placeholder="Street, City, Country"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {mode === 'email' && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Recipient Email</label>
                <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Message Body</label>
                <textarea
                  rows={3}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {mode === 'phone' && (
            <div>
              <label className={labelCls}>Phone Number (with country code)</label>
              <input
                type="tel"
                value={phoneNum}
                onChange={(e) => setPhoneNum(e.target.value)}
                placeholder="+923000000000"
                className={inputCls}
              />
            </div>
          )}

          {mode === 'whatsapp' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Country Code</label>
                <input
                  type="text"
                  value={waCode}
                  onChange={(e) => setWaCode(e.target.value)}
                  placeholder="92"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>WhatsApp Phone Number</label>
                <input
                  type="tel"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="3000000000"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3">
                <label className={labelCls}>Pre-filled Message (Optional)</label>
                <textarea
                  rows={3}
                  value={waText}
                  onChange={(e) => setWaText(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {mode === 'sms' && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Recipient Phone Number</label>
                <input type="tel" value={smsPhone} onChange={(e) => setSmsPhone(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>SMS Message</label>
                <textarea rows={3} value={smsBody} onChange={(e) => setSmsBody(e.target.value)} className={inputCls} />
              </div>
            </div>
          )}

          {mode === 'location' && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Latitude</label>
                  <input type="text" value={lat} onChange={(e) => setLat(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Longitude</label>
                  <input type="text" value={lng} onChange={(e) => setLng(e.target.value)} className={inputCls} />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      checked={locFormat === 'maps'}
                      onChange={() => setLocFormat('maps')}
                    />
                    Google Maps Link
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      checked={locFormat === 'geo'}
                      onChange={() => setLocFormat('geo')}
                    />
                    Standard geo: URI
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-slate-800"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Use My Location
                </button>
              </div>
            </div>
          )}

          {mode === 'image' && (
            <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div>
                <label className={labelCls}>Upload Image to Encode in QR</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImagePayloadUpload}
                  className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-700 dark:text-slate-300"
                />
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  QR codes store up to ~2.9 KB of raw data. Uploaded images are automatically compressed locally into a
                  micro WebP/JPEG data URL so they fit inside a real scannable QR code.
                </p>
              </div>

              {rawImageSrc && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Max Dimension ({imageCompressDim}px)</label>
                    <input
                      type="range"
                      min={16}
                      max={96}
                      value={imageCompressDim}
                      onChange={(e) => setImageCompressDim(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Compression Quality ({Math.round(imageCompressQuality * 100)}%)</label>
                    <input
                      type="range"
                      min={0.1}
                      max={0.9}
                      step={0.05}
                      value={imageCompressQuality}
                      onChange={(e) => setImageCompressQuality(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  {imageInfo && (
                    <p className="sm:col-span-2 font-mono text-xs text-slate-600 dark:text-slate-300">{imageInfo}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* QR Customization Controls */}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance & Branding Customization
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>QR Foreground</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Background</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Error Correction</label>
                <select
                  value={logoSrc ? 'H' : ecc}
                  disabled={Boolean(logoSrc)}
                  onChange={(e) => setEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                  className={inputCls}
                >
                  <option value="L">Low (7%)</option>
                  <option value="M">Medium (15%)</option>
                  <option value="Q">Quartile (25%)</option>
                  <option value="H">High (30% - Best for Logos)</option>
                </select>
              </div>

              <div>
                <label className={labelCls}>Export Size ({qrSize}px)</label>
                <input
                  type="range"
                  min={180}
                  max={800}
                  step={20}
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <label className={labelCls}>Quiet Zone Margin ({margin})</label>
                <input
                  type="range"
                  min={0}
                  max={6}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <label className={labelCls}>Center Logo Overlay</label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                    <Upload className="h-3.5 w-3.5" />
                    {logoSrc ? 'Change Logo' : 'Add Logo'}
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {logoSrc && (
                    <button
                      type="button"
                      onClick={() => setLogoSrc('')}
                      aria-label="Remove logo"
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {logoSrc && (
              <div className="mt-4">
                <label className={labelCls}>Logo Scale ({logoScale}%)</label>
                <input
                  type="range"
                  min={12}
                  max={30}
                  value={logoScale}
                  onChange={(e) => setLogoScale(Number(e.target.value))}
                  className="w-full max-w-xs"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Preview & Export */}
        <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-5">
          <div className="flex w-full flex-col items-center">
            <p className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">Live QR Preview</p>

            <div className="flex min-h-[260px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <canvas
                ref={canvasRef}
                className={`max-h-[280px] max-w-full rounded ${qrError ? 'hidden' : 'block'}`}
              />
              {qrError && <p className="max-w-xs text-center text-sm text-amber-700 dark:text-amber-300">{qrError}</p>}
            </div>
          </div>

          <div className="mt-6 w-full space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadRaster('png')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => handleDownloadRaster('jpg')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                JPG
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                SVG
              </button>
            </div>

            {payload && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(payload);
                  notify(ok ? 'Encoded payload copied to clipboard' : 'Copy failed', ok ? 'success' : 'error');
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Encoded Payload
              </button>
            )}
          </div>
        </div>
      </div>
    </ToolShell>
  );
}
