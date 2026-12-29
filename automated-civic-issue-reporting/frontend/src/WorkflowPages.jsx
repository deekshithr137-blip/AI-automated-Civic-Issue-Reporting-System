import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import api, { uploadBase } from './api';
import { useAuth } from './App';

const DEFAULT_MAP_CENTER = [12.9716, 77.5946];

function LocationPickerEvents({ onPick }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function LocationPickerCenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null) {
      map.setView([lat, lng], Math.max(map.getZoom(), 15));
    }
  }, [map, lat, lng]);
  return null;
}

const categories = [
  'Pothole',
  'Garbage',
  'Water Leakage',
  'Drainage Problem',
  'Streetlight Problem',
  'Illegal Dumping',
  'Public Property Damage',
];
const statuses = ['Submitted', 'Verified', 'Assigned', 'In Progress', 'Resolved', 'Rejected'];
const emptyForm = { title: '', description: '', category: '', address: '', latitude: '', longitude: '' };
const maxImageSize = 8 * 1024 * 1024;
const allowedExtensions = ['png', 'jpg', 'jpeg', 'webp'];
const displayStatus = status => status === 'Resolved' ? 'Solved' : status;

function PageHeading({ title, description }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="muted mt-1">{description}</p>
    </div>
  );
}

function FormField({ label, ...props }) {
  return (
    <label className="block mb-4">
      <span className="block text-sm font-semibold mb-2">{label}</span>
      <input className="field" {...props} />
    </label>
  );
}

export function Landing() {
  const workflows = [
    ['01', 'Upload a photo', 'Add an image and location when you report a civic issue.', '/report', 'Start a report'],
    ['02', 'AI classification', 'Get a category suggestion from the image when the trained model is installed.', '/report', 'Try image classification'],
    ['03', 'Track resolution', 'See the current status and history of your submitted reports.', '/complaints', 'Track my reports'],
  ];

  return (
    <div className="min-h-screen overflow-hidden bg-white">
      <nav className="landing-nav">
        <Link className="flex items-center gap-3 no-underline text-slate-900" to="/">
          <span className="brand-mark">⌂</span><b className="text-xl">CivicPulse</b>
        </Link>
        <div className="flex items-center gap-3">
          <Link className="text-slate-600 no-underline font-semibold" to="/login">Login</Link>
          <Link className="btn" to="/register">Get started</Link>
        </div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">● SMARTER CIVIC SERVICES</div>
          <h1>Report issues.<br /><span>Improve your city.</span></h1>
          <p>AI-assisted civic issue reporting, precise location intelligence, and transparent resolution tracking in one professional platform.</p>
          <div className="hero-actions">
            <Link to="/report" className="btn">Report an issue →</Link>
            <Link to="/complaints" className="btn secondary-btn">Track a report</Link>
          </div>
        </div>
        <div className="city-stage" aria-label="3D city service illustration">
          <div className="city-grid" /><div className="tower" />
          <div className="orbit-card one"><div className="flex items-center gap-3"><span className="orbit-dot">✓</span><div><b className="block text-sm">Verified</b><small className="muted">Issue reported</small></div></div></div>
          <div className="orbit-card two"><div className="flex items-center gap-3"><span className="orbit-dot">↗</span><div><b className="block text-sm">In progress</b><small className="muted">Team assigned</small></div></div></div>
        </div>
      </section>
      <section className="feature-strip" aria-label="CivicPulse workflows">
        {workflows.map(([number, title, description, href, action]) => (
          <Link className="card feature-link" key={number} to={href}>
            <div className="feature-number">{number}</div>
            <h2 className="font-bold mt-4 text-lg">{title}</h2>
            <p className="muted mt-2 text-sm leading-6">{description}</p>
            <span className="feature-action">{action} <span aria-hidden="true">→</span></span>
          </Link>
        ))}
      </section>
      <footer className="bg-slate-950 text-slate-300 py-8 text-center text-sm">CivicPulse · Academic mini-project demonstration · Not an official government service</footer>
    </div>
  );
}

export function Login() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', response.data.access_token);
      setUser(response.data.user);
      const destination = location.state?.from;
      navigate(destination ? `${destination.pathname}${destination.search || ''}` : response.data.user.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Login failed. Check that the backend is running and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-20 card">
      <PageHeading title="Sign in" description="Access your CivicPulse account" />
      <form onSubmit={submit}>
        <FormField label="Email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
        <FormField label="Password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
        {error && <p className="text-red-600 mb-3" role="alert">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
      </form>
      <p className="mt-4 text-sm">New user? <Link className="text-blue-600" to="/register">Register</Link></p>
    </div>
  );
}

export function Report() {
  const { user } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [aiStatus, setAiStatus] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submittedReport, setSubmittedReport] = useState(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const submitting = useRef(false);
  const parsedLat = form.latitude !== '' ? Number(form.latitude) : NaN;
  const parsedLng = form.longitude !== '' ? Number(form.longitude) : NaN;
  const hasValidPin = (
    Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90
    && Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180
  );
  const pinPosition = hasValidPin ? [parsedLat, parsedLng] : null;
  const aiMessage = (aiStatus?.message || 'a trained model is not installed').replace(/[.!?]+$/, '');

  useEffect(() => {
    api.get('/ai/status').then(response => setAiStatus(response.data)).catch(() => {
      setAiStatus({ ready: false, message: 'AI status is unavailable. Check that the backend is running.' });
    });
  }, []);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function updateField(key, value) {
    setForm(current => ({ ...current, [key]: value }));
    setSubmittedReport(null);
    setNotice('');
  }

  function selectImage(event) {
    const selected = event.target.files?.[0];
    setError('');
    setNotice('');
    setSubmittedReport(null);
    setPrediction(null);
    if (!selected) {
      setFile(null);
      return;
    }
    const extension = selected.name.split('.').pop()?.toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      setFile(null);
      setError('Choose a PNG, JPG, JPEG, or WEBP image.');
      event.target.value = '';
      return;
    }
    if (selected.size > maxImageSize) {
      setFile(null);
      setError('The image must be 8 MB or smaller. Choose a smaller photo and try again.');
      event.target.value = '';
      return;
    }
    setFile(selected);
  }

  async function analyzeImage() {
    if (!file) {
      setError('Choose a photo before requesting AI classification.');
      return;
    }
    setBusy('analyze');
    setError('');
    setNotice('');
    try {
      const data = new FormData();
      data.append('image', file);
      const response = await api.post('/ai/predict', data);
      setPrediction(response.data);
      if (response.data.predicted_category) updateField('category', response.data.predicted_category);
      else setNotice(response.data.message || 'No category prediction was returned.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Image classification failed. Check the backend connection and try again.');
    } finally {
      setBusy('');
    }
  }

  function setCoordinates(latitude, longitude) {
    const lat = Number(latitude).toFixed(6);
    const lng = Number(longitude).toFixed(6);
    setForm(current => ({ ...current, latitude: lat, longitude: lng }));
    setSubmittedReport(null);
    setNotice('');
    setError('');
  }

  function clearCoordinates() {
    setForm(current => ({ ...current, latitude: '', longitude: '' }));
  }

  function useGps() {
    if (!window.isSecureContext) {
      setShowMapPicker(true);
      setError('Browser GPS requires HTTPS on another device. Open the https:// URL or tap the map below to pin the location.');
      return;
    }
    if (!navigator.geolocation) {
      setShowMapPicker(true);
      setError('This browser does not support GPS location. Tap the map below to pin the location.');
      return;
    }
    setBusy('gps');
    setError('');
    setNotice('Getting your GPS location…');
    navigator.geolocation.getCurrentPosition(
      position => {
        setCoordinates(position.coords.latitude, position.coords.longitude);
        setShowMapPicker(true);
        setNotice(`GPS location pinned (${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}).`);
        setBusy('');
      },
      geoError => {
        setNotice('');
        setBusy('');
        setShowMapPicker(true);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError('Location permission denied. Allow location access in your browser settings, or tap the map below.');
        } else if (geoError.code === geoError.TIMEOUT) {
          setError('GPS timed out. Move to an open area, try again, or tap the map below.');
        } else {
          setError('Location is currently unavailable on this device. Tap the map below to pin the location.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  async function submitReport(event) {
    event.preventDefault();
    if (submitting.current) return;
    const hasLatitude = form.latitude !== '';
    const hasLongitude = form.longitude !== '';
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (hasLatitude !== hasLongitude) {
      setError('Enter both latitude and longitude, or leave both empty.');
      return;
    }
    if (hasLatitude && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (hasLongitude && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    submitting.current = true;
    const formElement = event.currentTarget;
    setBusy('submit');
    setError('');
    setNotice('');
    setSubmittedReport(null);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => data.append(key, value));
      if (file) data.append('image', file);
      data.append('ai_mode', prediction?.mode || 'unavailable');
      if (prediction?.confidence != null) data.append('confidence', prediction.confidence);
      if (prediction?.department) data.append('department', prediction.department);
      const response = await api.post('/complaints', data);
      setError('');
      setSubmittedReport({
        ...form,
        complaintCode: response.data.complaint_code,
        reporter: user?.full_name || user?.email || 'Signed-in user',
        imageName: file?.name || '',
      });
      setNotice('Your report was submitted successfully.');
      setForm(emptyForm);
      setFile(null);
      setPrediction(null);
      formElement?.reset();
    } catch (requestError) {
      setNotice('');
      setSubmittedReport(null);
      setError(requestError.response?.data?.error || 'Report submission failed. Check the backend connection and try again.');
    } finally {
      submitting.current = false;
      setBusy('');
    }
  }

  return (
    <>
      <PageHeading title="Report a civic issue" description="Add a photo, choose a category, and submit your report for resolution tracking." />
      <form className="card max-w-3xl space-y-4" onSubmit={submitReport}>
        <FormField label="Complaint title" value={form.title} onChange={event => updateField('title', event.target.value)} placeholder="For example: Pothole near the bus stop" required />
        <label className="block">
          <span className="block text-sm font-semibold mb-2">Description</span>
          <textarea className="field" rows="3" value={form.description} onChange={event => updateField('description', event.target.value)} placeholder="Describe the issue and nearby landmarks." />
        </label>
        <div>
          <span className="block text-sm font-semibold mb-2">Photo evidence <span className="muted font-normal">(optional, max 8 MB)</span></span>
          <label className="image-picker">
            <input className="sr-only" type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" onChange={selectImage} />
            <span className="btn">Choose a photo</span>
            <span className="muted text-sm">{file ? file.name : 'PNG, JPG, JPEG or WEBP'}</span>
          </label>
          {preview && <img className="upload-preview" src={preview} alt="Selected civic issue photo preview" />}
        </div>
        {aiStatus && !aiStatus.ready && (
          <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900" role="status">
            AI classification is not available: {aiMessage}. You can still submit the report by choosing a category manually.
          </p>
        )}
        {file && (
          <button type="button" className="btn" onClick={analyzeImage} disabled={busy !== '' || !aiStatus?.ready}>
            {busy === 'analyze' ? 'Classifying photo…' : 'Classify photo with AI'}
          </button>
        )}
        {prediction?.predicted_category && (
          <p className="rounded-xl bg-blue-50 p-3 text-sm" role="status">
            Suggested category: <b>{prediction.predicted_category}</b>
            {prediction.confidence != null && ` · ${(prediction.confidence * 100).toFixed(1)}% confidence`}
          </p>
        )}
        <label className="block">
          <span className="block text-sm font-semibold mb-2">Category</span>
          <select className="field" required value={form.category} onChange={event => updateField('category', event.target.value)}>
            <option value="">Choose category</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </label>
        <div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn bg-slate-700" onClick={useGps} disabled={busy !== ''}>
              {busy === 'gps' ? 'Getting GPS…' : 'Use my GPS location'}
            </button>
            <button type="button" className="btn secondary-btn" onClick={() => setShowMapPicker(open => !open)}>
              {showMapPicker ? 'Hide map picker' : 'Pick location on map'}
            </button>
            {hasValidPin && (
              <button type="button" className="btn secondary-btn" onClick={clearCoordinates}>Clear pin</button>
            )}
          </div>
          <p className="muted text-xs mt-2">
            GPS requires HTTPS on other devices. Over HTTP/LAN, click <b>Pick location on map</b> and tap the exact spot to auto-fill latitude and longitude.
          </p>
          {showMapPicker && (
            <div className="map-card card mt-3">
              <p className="muted text-xs mb-2 px-1">
                Tap or click anywhere on the map to place the issue pin.
              </p>
              <MapContainer center={pinPosition || DEFAULT_MAP_CENTER} zoom={pinPosition ? 15 : 12} style={{ height: 300 }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                <LocationPickerEvents onPick={setCoordinates} />
                <LocationPickerCenter lat={hasValidPin ? parsedLat : null} lng={hasValidPin ? parsedLng : null} />
                {pinPosition && <Marker position={pinPosition} />}
              </MapContainer>
            </div>
          )}
        </div>
        <FormField label="Address / landmark" value={form.address} onChange={event => updateField('address', event.target.value)} placeholder="Street, neighborhood, or landmark" />
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Latitude (optional)" type="number" step="any" min="-90" max="90" value={form.latitude} onChange={event => updateField('latitude', event.target.value)} />
          <FormField label="Longitude (optional)" type="number" step="any" min="-180" max="180" value={form.longitude} onChange={event => updateField('longitude', event.target.value)} />
        </div>
        {error && <p className="text-red-700 text-sm" role="alert">{error}</p>}
        {notice && !error && <section className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900" role="status">
          <h2 className="font-bold text-base">{notice}</h2>
          {submittedReport && <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div><dt className="font-semibold">Report ID</dt><dd>{submittedReport.complaintCode}</dd></div>
            <div><dt className="font-semibold">Reported by</dt><dd>{submittedReport.reporter}</dd></div>
            <div><dt className="font-semibold">Title</dt><dd>{submittedReport.title}</dd></div>
            <div><dt className="font-semibold">Category</dt><dd>{submittedReport.category}</dd></div>
            <div><dt className="font-semibold">Status</dt><dd>Submitted</dd></div>
            {submittedReport.address && <div><dt className="font-semibold">Address</dt><dd>{submittedReport.address}</dd></div>}
            {submittedReport.latitude && submittedReport.longitude && <div><dt className="font-semibold">Coordinates</dt><dd>{submittedReport.latitude}, {submittedReport.longitude}</dd></div>}
            {submittedReport.imageName && <div><dt className="font-semibold">Photo</dt><dd>{submittedReport.imageName}</dd></div>}
            {submittedReport.description && <div className="sm:col-span-2"><dt className="font-semibold">Description</dt><dd className="whitespace-pre-wrap">{submittedReport.description}</dd></div>}
          </dl>}
          {submittedReport && <Link className="mt-3 inline-block text-blue-800 underline" to="/complaints">Track this report</Link>}
        </section>}
        <button className="btn w-full" disabled={busy !== ''}>{busy === 'submit' ? 'Submitting report…' : 'Submit report'}</button>
      </form>
    </>
  );
}

export function Complaints() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  const activeRef = useRef(true);
  const detailRequestRef = useRef(0);

  async function loadReports() {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/complaints', { params: { all: true } });
      if (activeRef.current) setRows(response.data);
    } catch (requestError) {
      if (activeRef.current) {
        setError(requestError.response?.data?.error || 'Could not load reports. Check that you are signed in and the backend is running.');
      }
    } finally {
      if (activeRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    activeRef.current = true;
    loadReports();
    return () => { activeRef.current = false; };
  }, []);

  async function showDetails(code) {
    const requestId = ++detailRequestRef.current;
    setSelected(code);
    setDetail(null);
    setDetailError('');
    try {
      const response = await api.get(`/complaints/${code}`);
      if (activeRef.current && detailRequestRef.current === requestId) {
        setDetail(response.data);
      }
    } catch (requestError) {
      if (activeRef.current && detailRequestRef.current === requestId) {
        setDetailError(requestError.response?.data?.error || 'Could not load the report history. Try again.');
      }
    }
  }

  function exportCsv() {
    const csvRows = [
      'Complaint ID,Title,Category,Department,Status',
      ...filteredRows.map(row => [row.complaint_code, row.title, row.category, row.department_name || '', row.status]
        .map(value => `"${String(value || '').replaceAll('"', '""')}"`).join(',')),
    ];
    const url = URL.createObjectURL(new Blob([csvRows.join('\n')], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'civicpulse-complaints.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const filteredRows = rows.filter(row =>
    (row.complaint_code + row.title + row.category + row.status).toLowerCase().includes(search.toLowerCase()) &&
    (status === 'All' || row.status === status)
  );

  return (
    <>
      <PageHeading title="All reports" description="Browse reports submitted by citizens and track their status." />
      <div className="grid md:grid-cols-[1fr_220px_auto_auto] gap-3 mb-4">
        <input className="field" aria-label="Search reports" placeholder="Search ID, title, category or status" value={search} onChange={event => setSearch(event.target.value)} />
        <select className="field" aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All</option>{statuses.map(value => <option key={value}>{value}</option>)}
        </select>
        <button className="btn secondary-btn" type="button" onClick={loadReports} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        {user?.role === 'admin' && <button className="btn" type="button" onClick={exportCsv} disabled={!filteredRows.length}>Export CSV</button>}
      </div>
      {error && <p className="text-red-700 mb-4" role="alert">{error}</p>}
      <div className="grid xl:grid-cols-[1fr_360px] gap-4">
        <div className="card">
          {loading ? <p className="muted">Loading reports…</p> : filteredRows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-slate-400"><th className="p-2">Report</th><th className="p-2">Category</th><th className="p-2">Tracking</th><th className="p-2 text-right">Status</th></tr></thead>
                <tbody>{filteredRows.map(row => (
                  <tr className="border-t" key={row.complaint_code}>
                    <td className="p-2">{row.complaint_code}<small className="block muted">{row.title}</small></td>
                    <td className="p-2">{row.category}</td>
                    <td className="p-2"><button className="detail-row" type="button" onClick={() => showDetails(row.complaint_code)}>View updates</button></td>
                    <td className="p-2 text-right"><span className={`pill ${row.status === 'Resolved' ? 'solved' : ''}`}>{displayStatus(row.status)}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="muted">{rows.length ? 'No reports match your search.' : 'No reports have been submitted yet.'}</p>}
        </div>
        {selected && (
          <section className="card complaint-detail" aria-live="polite">
            <button className="ai-close float-right" type="button" onClick={() => { setSelected(''); setDetail(null); setDetailError(''); }}>Close</button>
            <p className="eyebrow">REPORT HISTORY</p>
            {detailError ? <p className="text-red-700 mt-5" role="alert">{detailError}</p> : detail ? (
              <>
                <h2 className="text-xl font-bold mt-4">{detail.complaint.title}</h2>
                <p className="muted text-sm mt-1">{detail.complaint.complaint_code}</p>
                {detail.complaint.image_url && <img className="detail-image" src={`${uploadBase}${detail.complaint.image_url}`} alt="Submitted issue evidence" />}
                <div className="detail-grid">
                  <div><small>Reporter</small><b>{detail.complaint.full_name}</b></div>
                  <div><small>Category</small><b>{detail.complaint.category}</b></div>
                  <div><small>Status</small><b>{displayStatus(detail.complaint.status)}</b></div>
                  <div><small>Department</small><b>{detail.complaint.department_name || 'Unassigned'}</b></div>
                  <div><small>Address</small><b>{detail.complaint.address || 'Not provided'}</b></div>
                  {detail.complaint.latitude != null && detail.complaint.longitude != null && <div><small>Coordinates</small><b>{detail.complaint.latitude}, {detail.complaint.longitude}</b></div>}
                </div>
                {detail.complaint.description && <p className="mt-4 whitespace-pre-wrap">{detail.complaint.description}</p>}
                <h3 className="font-bold mt-5 mb-3">Status updates</h3>
                {detail.history.length ? (
                  <div className="timeline">{detail.history.map((item, index) => (
                    <div className="timeline-item" key={`${item.new_status}-${index}`}>
                      <span className="timeline-dot" />
                      <div><b>{displayStatus(item.new_status)}</b><small className="block muted">{item.remarks || 'Status updated'}</small></div>
                    </div>
                  ))}</div>
                ) : <p className="muted text-sm">No status updates have been recorded yet.</p>}
              </>
            ) : <p className="muted mt-5">Loading report history…</p>}
          </section>
        )}
      </div>
    </>
  );
}

export function ComplaintDetailPage() {
  const { code } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get(`/complaints/${code}`)
      .then(response => {
        if (!cancelled) setDetail(response.data);
      })
      .catch(requestError => {
        if (!cancelled) setError(requestError.response?.data?.error || 'Could not load this report. Try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [code]);

  const complaint = detail?.complaint;

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-4">
        <Link className="text-blue-700 underline" to="/map">← Back to issue map</Link>
        <Link className="text-blue-700 underline" to="/complaints">All reports</Link>
      </div>
      <PageHeading
        title={complaint?.title || 'Report details'}
        description={`Full details for report ${code}.`}
      />
      {error
        ? <p className="text-red-700" role="alert">{error}</p>
        : loading
          ? <p className="muted" role="status">Loading report details…</p>
          : complaint && (
            <section className="card complaint-detail">
              <p className="eyebrow">REPORT {complaint.complaint_code}</p>
              {complaint.image_url ? (
                <>
                  <img
                    className="detail-image-full"
                    src={`${uploadBase}${complaint.image_url}`}
                    alt={`Photo submitted for ${complaint.title}`}
                  />
                  <a
                    className="mt-3 inline-block text-blue-700 underline"
                    href={`${uploadBase}${complaint.image_url}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open original photo
                  </a>
                </>
              ) : <p className="muted mt-4">No photo was attached to this report.</p>}
              <div className="detail-grid">
                <div><small>Reporter</small><b>{complaint.full_name}</b></div>
                <div><small>Category</small><b>{complaint.category}</b></div>
                <div><small>Status</small><b>{displayStatus(complaint.status)}</b></div>
                <div><small>Department</small><b>{complaint.department_name || 'Unassigned'}</b></div>
                <div><small>Address</small><b>{complaint.address || 'Not provided'}</b></div>
                {complaint.latitude != null && complaint.longitude != null && (
                  <div><small>Coordinates</small><b>{complaint.latitude}, {complaint.longitude}</b></div>
                )}
                {complaint.created_at && (
                  <div><small>Reported</small><b>{new Date(complaint.created_at).toLocaleString()}</b></div>
                )}
              </div>
              {complaint.description && <p className="mt-4 whitespace-pre-wrap">{complaint.description}</p>}
              <h2 className="font-bold mt-6 mb-3">Status history</h2>
              {detail.history.length ? (
                <div className="timeline">
                  {detail.history.map((item, index) => (
                    <div className="timeline-item" key={`${item.new_status}-${index}`}>
                      <span className="timeline-dot" />
                      <div>
                        <b>{displayStatus(item.new_status)}</b>
                        <small className="block muted">
                          {item.remarks || 'Status updated'}
                          {item.created_at && ` · ${new Date(item.created_at).toLocaleString()}`}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="muted text-sm">No status updates have been recorded yet.</p>}
            </section>
          )}
    </>
  );
}
