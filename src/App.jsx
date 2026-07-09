import { useState, useEffect, useCallback, useRef, Component } from "react";
import {
  EXCLUDED_DEFAULT, EXCLUDED_FOLDERS, PILLARS, HASHTAGS, CAPTIONS,
  shuffleArray, buildClusterPlaylist, buildBalancedPillarCycle,
  postDaysFor, nextCaption
} from "./data";

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) return (
      <div style={{ padding: '2rem', fontFamily: 'sans-serif', maxWidth: 600, margin: '4rem auto', textAlign: 'center' }}>
        <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>🌻</div>
        <h2 style={{ color: '#2D5A27', marginBottom: '0.5rem' }}>Something went wrong</h2>
        <p style={{ color: '#666', marginBottom: '1.5rem' }}>{this.state.error?.message}</p>
        <button onClick={() => { this.setState({ hasError: false }); window.location.reload(); }}
          style={{ background: '#D4A017', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'inherit' }}>
          Reload App
        </button>
      </div>
    );
    return this.props.children;
  }
}

export { ErrorBoundary };

// ── HELPERS ──────────────────────────────────────────────────────────
function isExcluded(name, excluded) {
  const base = (name || '').replace(/\.[^.]+$/, '');
  for (const ex of excluded) {
    if (base.includes(ex) || ex.includes(base)) return true;
  }
  return false;
}

function formatDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function PillarChip({ pillarId, small }) {
  const p = PILLARS.find(x => x.id === pillarId);
  if (!p) return null;
  return (
    <span style={{
      background: p.bg, color: p.color,
      border: `1px solid ${p.color}40`,
      borderRadius: 12, padding: small ? '2px 8px' : '3px 10px',
      fontSize: small ? '0.68rem' : '0.75rem', fontWeight: 700
    }}>{p.label}</span>
  );
}

// ── TOAST ─────────────────────────────────────────────────────────────
function Toast({ message }) {
  if (!message) return null;
  return (
    <div style={{
      position: 'fixed', bottom: '1.5rem', left: '50%', transform: 'translateX(-50%)',
      background: '#2D5A27', color: '#fff', padding: '10px 22px',
      borderRadius: 20, fontSize: '0.83rem', fontWeight: 600,
      zIndex: 9999, pointerEvents: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.2)'
    }}>{message}</div>
  );
}

// ── SWAP MODAL ────────────────────────────────────────────────────────
function SwapModal({ post, allPhotos, excluded, onConfirm, onClose }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const fileRef = useRef();

  const eligible = allPhotos
    .filter(p => !isExcluded(p.name, excluded))
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));

  function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const uploaded = {
        id: 'upload-' + Date.now(),
        name: file.name,
        mimeType: file.type,
        thumbnailLink: ev.target.result,
        isLocal: true
      };
      onConfirm(uploaded);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
      zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: '#FFF8E7', borderRadius: 12, width: '100%', maxWidth: 860,
        maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 8px 40px rgba(0,0,0,0.25)'
      }}>
        <div style={{ background: '#2D5A27', padding: '1.2rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: "'Cormorant Garamond', serif", color: '#D4A017', fontSize: '1.2rem', fontWeight: 600 }}>🌻 Swap Photo</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.4rem', cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.2rem 1.5rem' }}>
          {post.photoThumb && (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#FDF6DC', border: '1px solid #F5E6B8', borderRadius: 8, padding: 12, marginBottom: '1rem' }}>
              <img src={post.photoThumb} alt="current" style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 6 }} />
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#666', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Currently assigned</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{post.photoName?.replace(/\.[^.]+$/, '')}</div>
              </div>
            </div>
          )}
          <div
            onClick={() => fileRef.current?.click()}
            style={{ border: '2px dashed #D4A017', borderRadius: 10, padding: '1.5rem', textAlign: 'center', cursor: 'pointer', marginBottom: '1rem' }}
          >
            <div style={{ fontSize: '1.5rem', marginBottom: 6 }}>📤</div>
            <div style={{ fontSize: '0.83rem', color: '#666' }}><strong>Upload a new photo</strong> — click to browse from your device</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*,video/*" style={{ display: 'none' }} onChange={handleUpload} />
          <div style={{ display: 'flex', gap: 8, marginBottom: '0.75rem' }}>
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search gallery by filename..."
              style={{ flex: 1, padding: '10px 14px', border: '1.5px solid #E8E0D0', borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: '#FFF8E7' }}
            />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#666', marginBottom: 10 }}>{eligible.length} photos available</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
            {eligible.map(photo => (
              <div
                key={photo.id}
                onClick={() => setSelected(photo)}
                style={{
                  position: 'relative', aspectRatio: '1', borderRadius: 8, overflow: 'hidden',
                  cursor: 'pointer', border: selected?.id === photo.id ? '2px solid #D4A017' : '2px solid transparent',
                  background: '#F5F5F0', transition: 'border 0.15s'
                }}
              >
                {photo.thumbnailLink
                  ? <img src={photo.thumbnailLink.replace('=s220', '=s400')} alt={photo.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                  : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>
                      {photo.mimeType?.includes('video') ? '🎬' : '🖼'}
                    </div>
                }
                {selected?.id === photo.id && (
                  <div style={{ position: 'absolute', top: 5, right: 5, background: '#D4A017', color: '#fff', width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 700 }}>✓</div>
                )}
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.65))', color: '#fff', fontSize: '0.55rem', padding: '10px 4px 4px', wordBreak: 'break-all' }}>
                  {photo.name?.replace(/\.[^.]+$/, '').substring(0, 25)}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #E8E0D0', background: '#fff', display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            onClick={() => selected && onConfirm(selected)}
            disabled={!selected}
            style={{
              background: selected ? '#D4A017' : '#E8E0D0', color: selected ? '#fff' : '#999',
              border: 'none', borderRadius: 8, padding: '10px 22px', fontFamily: 'inherit',
              fontSize: '0.85rem', fontWeight: 600, cursor: selected ? 'pointer' : 'not-allowed'
            }}
          >✓ Confirm Swap</button>
          <button onClick={onClose} style={{ background: 'transparent', border: '1.5px solid #2D5A27', color: '#2D5A27', borderRadius: 8, padding: '10px 22px', fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          {selected && <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#666' }}>→ {selected.name?.replace(/\.[^.]+$/, '')}</span>}
        </div>
      </div>
    </div>
  );
}

// ── POST DETAIL PANEL ─────────────────────────────────────────────────
function PostDetailPanel({ post, onSwap, onLock, onRegen, onCaptionEdit, onCopy, onClose }) {
  const [note, setNote] = useState('');
  const pillar = PILLARS.find(p => p.id === post.pillar);

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 500,
      background: '#fff', borderTop: '3px solid #D4A017',
      boxShadow: '0 -4px 30px rgba(0,0,0,0.12)',
      padding: '1.25rem 1.5rem', maxHeight: '65vh', overflowY: 'auto'
    }}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.1rem', color: '#2D5A27', fontWeight: 600 }}>
              {post.dateStr} — {post.type}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              <PillarChip pillarId={post.pillar} small />
              <span style={{ background: '#F5F5F0', color: '#666', borderRadius: 12, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 600 }}>
                📎 {post.photoName?.replace(/\.[^.]+$/, '')}
              </span>
              {post.milestone && <span style={{ background: '#FFF8F0', color: '#E67E22', borderRadius: 12, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700 }}>{post.milestone}</span>}
              {post.locked && <span style={{ background: '#E8F5E9', color: '#2D5A27', borderRadius: 12, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700 }}>🔒 Approved</span>}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, marginLeft: 12 }}>
            {post.photoThumb && (
              <img
                src={post.photoThumb} alt="thumb"
                onClick={onSwap}
                style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, cursor: 'pointer', border: '2px solid #E8E0D0' }}
                title="Click to swap"
              />
            )}
            <button onClick={onSwap} style={btnStyle('outline')}>🔄 Swap Photo</button>
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#666', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Caption</div>
        {/* key={post.caption} forces a clean remount whenever the caption changes,
            so the contentEditable DOM always shows the correct current text */}
        <div
          key={post.caption}
          contentEditable
          suppressContentEditableWarning
          onBlur={e => onCaptionEdit(e.currentTarget.textContent)}
          style={{ background: '#FFF8E7', border: '1px solid #E8E0D0', borderRadius: 8, padding: '0.75rem 1rem', fontSize: '0.85rem', lineHeight: 1.7, minHeight: 60, whiteSpace: 'pre-wrap', outline: 'none', marginBottom: '0.5rem' }}
        >{post.caption}</div>
        <div style={{ fontSize: '0.78rem', color: '#D4A017', fontWeight: 600, lineHeight: 1.8, marginBottom: '1rem' }}>{HASHTAGS[post.pillar]}</div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <button onClick={() => onRegen('')} style={btnStyle('primary')}>🔄 Try Another Caption</button>
          <button onClick={onLock} style={btnStyle(post.locked ? 'secondary' : 'outline')}>{post.locked ? '🔒 Approved' : '🔓 Approve & Lock'}</button>
          <button onClick={onCopy} style={btnStyle('secondary')}>📋 Copy Caption</button>
          <button onClick={onSwap} style={btnStyle('outline')}>🔄 Swap Photo</button>
          <button onClick={onClose} style={{ ...btnStyle('outline'), marginLeft: 'auto' }}>✕ Close</button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text" value={note} onChange={e => setNote(e.target.value)}
            placeholder="Tell it what to change — e.g. 'shorter' or 'mention Eclipse'"
            style={{ flex: 1, padding: '10px 14px', border: '1.5px solid #E8E0D0', borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: '#FFF8E7' }}
          />
          <button onClick={() => { onRegen(note); setNote(''); }} style={btnStyle('secondary')}>Apply</button>
        </div>
      </div>
    </div>
  );
}

function btnStyle(variant) {
  const base = { border: 'none', borderRadius: 8, padding: '8px 18px', fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 };
  if (variant === 'primary') return { ...base, background: '#D4A017', color: '#fff' };
  if (variant === 'secondary') return { ...base, background: '#EEF4ED', color: '#2D5A27', border: '1px solid #A8BDA0' };
  return { ...base, background: 'transparent', color: '#2D5A27', border: '1.5px solid #2D5A27' };
}

// ── MAIN APP ──────────────────────────────────────────────────────────
export default function App() {
  // Auth
  const [accessToken, setAccessToken] = useState(null);
  const [clientId, setClientId] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);

  // Drive
  const [folderName, setFolderName] = useState('SUNFLOWER CONTENT GALLERY');
  const [folderId, setFolderId] = useState(null);
  const [folderStatus, setFolderStatus] = useState(null);
  const [allPhotos, setAllPhotos] = useState([]);
  const [loadStatus, setLoadStatus] = useState('');
  const [loadProgress, setLoadProgress] = useState(0);

  // Selection & exclusions
  const [selected, setSelected] = useState(new Set());
  const [excluded, setExcluded] = useState(new Set(EXCLUDED_DEFAULT));
  const [excludedFolders, setExcludedFolders] = useState(new Set(EXCLUDED_FOLDERS));
  const [exclInput, setExclInput] = useState('');
  const [folderExclInput, setFolderExclInput] = useState('');
  const [photoFilter, setPhotoFilter] = useState('all');

  // Settings
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [duration, setDuration] = useState(90);
  const [freq, setFreq] = useState(3);
  const [mix, setMix] = useState('balanced');
  const [captionLength, setCaptionLength] = useState('short');
  const captionLengthRef = useRef('short');
  // Keep ref in sync with state so handleRegen always reads current value
  useEffect(() => { captionLengthRef.current = captionLength; }, [captionLength]);
  const [activePillars, setActivePillars] = useState(['ritual','education','eva','community','culture']);
  const [milestones, setMilestones] = useState([{ date: '2026-07-18', label: '🌻 Cannabis Fest' }]);
  const [milestoneDate, setMilestoneDate] = useState('');
  const [milestoneLabel, setMilestoneLabel] = useState('');

  // Calendar
  const [calendarData, setCalendarData] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [genStatus, setGenStatus] = useState('');
  const [calView, setCalView] = useState('grid');

  // UI state
  const [activePostId, setActivePostId] = useState(null);
  const [swapPostId, setSwapPostId] = useState(null);
  const [toast, setToastMsg] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackChips, setFeedbackChips] = useState(new Set());

  // Restore from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('sfx_calendar_v2');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.calendarData?.length) {
          setCalendarData(data.calendarData.map(p => ({ ...p, date: new Date(p.date) })));
        }
      } catch(e) {}
    }
    // Check for OAuth token in hash
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const token = params.get('access_token');
    if (token) {
      history.replaceState(null, '', window.location.pathname);
      setAccessToken(token);
    }
  }, []);

  // Save to localStorage whenever calendar changes
  useEffect(() => {
    if (calendarData.length > 0) {
      try {
        localStorage.setItem('sfx_calendar_v2', JSON.stringify({ calendarData }));
      } catch(e) {}
    }
  }, [calendarData]);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  }

  // ── AUTH ──
  function handleConnect() {
    if (!clientId.trim()) return;
    localStorage.setItem('sfx_client_id', clientId);
    // Use the exact origin so it always matches Google Cloud Console
    const redirectUri = window.location.origin;
    const scope = 'https://www.googleapis.com/auth/drive.readonly';
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${encodeURIComponent(scope)}&prompt=consent`;
  }

  function handleTokenConnect() {
    if (tokenInput.trim()) setAccessToken(tokenInput.trim());
  }

  // ── DRIVE ──
  async function findFolder() {
    setFolderStatus({ type: 'loading', msg: 'Searching Drive...' });
    try {
      for (const q of [
        `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        `name='${folderName}' and mimeType='application/vnd.google-apps.shortcut' and trashed=false`
      ]) {
        const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,shortcutDetails)&includeItemsFromAllDrives=true&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${accessToken}` } });
        const d = await r.json();
        if (d.files?.length) {
          const f = d.files[0];
          const id = f.shortcutDetails ? f.shortcutDetails.targetId : f.id;
          setFolderId(id);
          setFolderStatus({ type: 'success', msg: `Found: ${f.name}`, id });
          return;
        }
      }
      setFolderStatus({ type: 'error', msg: `Folder "${folderName}" not found. Check the name or paste the folder ID directly.` });
    } catch(e) {
      setFolderStatus({ type: 'error', msg: e.message });
    }
  }

  async function loadPhotos() {
    if (!folderId || !accessToken) return;
    setAllPhotos([]);
    setLoadProgress(5);
    setLoadStatus('Connecting...');
    const photos = [];

    async function fetchFromFolder(id) {
      let pageToken = null;
      do {
        let url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${id}' in parents and trashed=false`)}&fields=files(id,name,mimeType,thumbnailLink,size),nextPageToken&pageSize=100&includeItemsFromAllDrives=true&supportsAllDrives=true`;
        if (pageToken) url += `&pageToken=${pageToken}`;
        const r = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
        const d = await r.json();
        if (d.error) throw new Error(d.error.message);
        if (d.files) {
          photos.push(...d.files.filter(f => f.mimeType?.includes('image/') || f.mimeType?.includes('video/')));
          const subfolders = d.files.filter(f => f.mimeType === 'application/vnd.google-apps.folder' && !excludedFolders.has(f.name));
          for (const sub of subfolders) {
            setLoadStatus(`Loading ${sub.name}...`);
            await fetchFromFolder(sub.id);
          }
        }
        pageToken = d.nextPageToken;
        setLoadProgress(Math.min(90, 10 + photos.length / 5));
        setLoadStatus(`${photos.length} files found...`);
      } while (pageToken);
    }

    try {
      await fetchFromFolder(folderId);
      setLoadProgress(100);
      setLoadStatus(`${photos.length} photos loaded`);
      setAllPhotos(photos);
    } catch(e) {
      setLoadStatus(`Error: ${e.message}`);
    }
  }

  // ── CALENDAR BUILD ──
  function getCaptionPool(pillar) {
    const pool = CAPTIONS[pillar] || CAPTIONS.ritual;
    if (captionLength === 'any') return pool;
    const sorted = [...pool].sort((a, b) => a.length - b.length);
    const half = Math.max(8, Math.ceil(sorted.length / 2));
    return captionLength === 'short' ? sorted.slice(0, half) : sorted.slice(sorted.length - half);
  }

  async function buildCalendar() {
    const selectedList = allPhotos.filter(p => selected.has(p.id) && !isExcluded(p.name, excluded));
    if (!selectedList.length) return;

    setGenerating(true);
    setGenStatus('Building posting schedule...');

    const lockedPosts = {};
    for (const p of calendarData) {
      if (p.locked) lockedPosts[p.dateStr] = p;
    }

    await new Promise(r => setTimeout(r, 300));
    setGenStatus('Clustering photos to avoid similar frames...');
    await new Promise(r => setTimeout(r, 300));

    const playlist = buildClusterPlaylist(selectedList);
    const pillars = activePillars.length ? activePillars : ['ritual','education','eva','community','culture'];
    const totalDays = parseInt(duration);
    const freqNum = parseInt(freq);
    const postDays = postDaysFor(freqNum);

    let estimatedPosts = 0;
    const startD = new Date(startDate + 'T12:00:00');
    for (let d = 0; d < totalDays; d++) {
      const dt = new Date(startD); dt.setDate(startD.getDate() + d);
      if (postDays.includes(dt.getDay())) estimatedPosts++;
    }

    const pillarCycle = buildBalancedPillarCycle(pillars, estimatedPosts);

    let typeCycle;
    if (mix === 'feed-heavy') typeCycle = ['Feed Photo','Feed Photo','Feed Photo','Feed Photo','Story'];
    else if (mix === 'reels-heavy') typeCycle = ['Reel','Feed Photo','Reel','Feed Photo','Story'];
    else if (mix === 'feed-only') typeCycle = ['Feed Photo','Feed Photo','Feed Photo'];
    else typeCycle = ['Feed Photo','Feed Photo','Reel','Feed Photo','Story','Feed Photo','Reel'];

    const usedByPillar = {};
    for (const p of pillars) usedByPillar[p] = new Set();

    const posts = [];
    let photoIdx = 0, postNum = 0;

    for (let d = 0; d < totalDays; d++) {
      const date = new Date(startD); date.setDate(startD.getDate() + d);
      if (!postDays.includes(date.getDay())) continue;

      const pillar = pillarCycle[postNum % pillarCycle.length];
      const type = typeCycle[postNum % typeCycle.length];
      const photo = playlist[photoIdx % playlist.length];
      photoIdx++;

      const dateStr = formatDate(date);
      const milestone = milestones.find(m => {
        const md = new Date(m.date + 'T12:00:00');
        return Math.abs(md - date) < 3 * 24 * 60 * 60 * 1000;
      });

      const captionPool = getCaptionPool(pillar);
      const unusedCaptions = captionPool.filter(c => !usedByPillar[pillar].has(c));
      const captionCandidates = unusedCaptions.length > 0 ? unusedCaptions : captionPool;
      const caption = milestone
        ? `${milestone.label} 🌻 This moment is everything. Eva is here and so are we — find your light. #SunflowerByEva #FindYourLight`
        : captionCandidates[Math.floor(Math.random() * captionCandidates.length)];

      if (!milestone) usedByPillar[pillar].add(caption);

      posts.push({
        id: `post-${postNum}`,
        date, dateStr,
        pillar,
        pillarLabel: PILLARS.find(p => p.id === pillar)?.label,
        type: milestone ? 'Feed Photo' : type,
        caption,
        hashtags: HASHTAGS[pillar],
        photo, photoName: photo?.name || 'TBD',
        photoThumb: photo?.thumbnailLink || null,
        milestone: milestone?.label || null,
        locked: false, captionHistory: []
      });

      postNum++;
    }

    // Restore locked posts
    const final = posts.map(p => {
      const locked = lockedPosts[p.dateStr];
      return locked ? { ...p, caption: locked.caption, photo: locked.photo, photoName: locked.photoName, photoThumb: locked.photoThumb, locked: true, captionHistory: locked.captionHistory || [] } : p;
    });

    setGenStatus('Calendar ready 🌻');
    await new Promise(r => setTimeout(r, 300));
    setCalendarData(final);
    setGenerating(false);
    setActivePostId(null);

    const lockedCount = Object.keys(lockedPosts).length;
    showToast(lockedCount > 0 ? `🌻 Calendar built — ${lockedCount} approved posts kept` : '🌻 Calendar ready');
  }

  // ── POST ACTIONS ── (all use functional state updates — no stale closures)
  function updatePost(id, updater) {
    setCalendarData(prev => prev.map(p => p.id === id ? updater(p) : p));
  }

  function handleSwapConfirm(photo) {
    if (!swapPostId) return;
    updatePost(swapPostId, p => ({ ...p, photo, photoName: photo.name, photoThumb: photo.thumbnailLink || null }));
    setAllPhotos(prev => prev.some(x => x.id === photo.id) ? prev : [photo, ...prev]);
    setSwapPostId(null);
    showToast('✓ Photo swapped');
  }

  function handleLock(id) {
    setCalendarData(prev => {
      const post = prev.find(p => p.id === id);
      if (!post) return prev;
      const nowLocked = !post.locked;
      showToast(nowLocked ? '🔒 Post approved and locked' : '🔓 Lock removed');
      return prev.map(p => p.id === id ? { ...p, locked: nowLocked } : p);
    });
  }

  function handleRegen(id, note) {
    // Use functional state update so we always read CURRENT calendarData,
    // never a stale snapshot from when the component last rendered.
    setCalendarData(prev => {
      const post = prev.find(p => p.id === id);
      if (!post) return prev;

      const history = [...(post.captionHistory || [])];
      if (post.caption) history.push(post.caption);

      const pillar = post.pillar;
      const allCaptions = CAPTIONS[pillar] || CAPTIONS.ritual;

      // Apply length filter using ref so it's always current
      const currentLength = captionLengthRef.current;
      let pool;
      if (currentLength === 'any') {
        pool = allCaptions;
      } else {
        const sorted = [...allCaptions].sort((a, b) => a.length - b.length);
        const half = Math.max(8, Math.ceil(sorted.length / 2));
        pool = currentLength === 'short' ? sorted.slice(0, half) : sorted.slice(sorted.length - half);
      }

      // Filter out already-used captions
      let candidates = pool.filter(c => c !== post.caption && !history.includes(c));
      if (!candidates.length) candidates = pool.filter(c => c !== post.caption);
      if (!candidates.length) candidates = [...allCaptions];

      // Apply note hints
      const n = note?.trim().toLowerCase();
      if (n) {
        const keywords = ['eclipse','golden hour','morning bloom','eva','initiative','sunflower'];
        const kw = keywords.find(k => n.includes(k));
        if (kw) { const f = candidates.filter(c => c.toLowerCase().includes(kw)); if (f.length) candidates = f; }
        if (n.includes('short')) candidates = [...candidates].sort((a,b) => a.length - b.length).slice(0, Math.max(3, Math.ceil(candidates.length/3)));
        if (n.includes('long') || n.includes('detail')) candidates = [...candidates].sort((a,b) => b.length - a.length).slice(0, Math.max(3, Math.ceil(candidates.length/3)));
      }

      const caption = candidates[Math.floor(Math.random() * candidates.length)];
      return prev.map(p => p.id === id ? { ...p, caption, captionHistory: history } : p);
    });
    showToast('🌻 New caption applied');
  }

  function handleCaptionEdit(id, text) {
    if (!text || !text.trim()) return;
    setCalendarData(prev => prev.map(p =>
      p.id === id ? { ...p, caption: text.trim() } : p
    ));
  }

  function handleCopy(id) {
    // Read from current state via functional approach
    setCalendarData(prev => {
      const post = prev.find(p => p.id === id);
      if (post) {
        navigator.clipboard.writeText(`${post.caption}\n\n${post.hashtags}`)
          .then(() => showToast('📋 Copied!'));
      }
      return prev; // no state change, just reading
    });
  }

  // ── EXPORTS ──
  function exportCSV() {
    const rows = [['Name','Caption','Scheduled Time','Labels']];
    for (const p of calendarData) {
      const t = p.date.toISOString().replace('T',' ').slice(0,16);
      const cap = `${p.caption}\n\n${p.hashtags}`.replace(/"/g,'""');
      rows.push([`"${p.photoName}"`, `"${cap}"`, t, `"${p.pillarLabel}"`]);
    }
    dl('Sunflower_Later_Import.csv', rows.map(r => r.join(',')).join('\n'), 'text/csv');
    showToast('📥 Exported for Later');
  }

  function exportFullCSV() {
    const rows = [['Date','Day','Post Type','Content Pillar','Photo File','Caption','Hashtags','Milestone']];
    for (const p of calendarData) {
      const day = p.date.toLocaleDateString('en-US', { weekday: 'long' });
      rows.push([p.dateStr, day, p.type, p.pillarLabel, p.photoName, `"${p.caption.replace(/"/g,'""')}"`, `"${p.hashtags}"`, p.milestone || '']);
    }
    dl('Sunflower_Content_Calendar.csv', rows.map(r => r.join(',')).join('\n'), 'text/csv');
    showToast('📥 Full CSV exported');
  }

  function dl(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click();
  }

  function copyAllCaptions() {
    const text = calendarData.map(p => `--- ${p.dateStr} | ${p.type} | ${p.pillarLabel} ---\n${p.caption}\n${p.hashtags}`).join('\n\n');
    navigator.clipboard.writeText(text).then(() => showToast('📋 All captions copied'));
  }

  // ── DERIVED STATE ──
  const activePost = calendarData.find(p => p.id === activePostId);
  const swapPost = calendarData.find(p => p.id === swapPostId);
  const approvedCount = calendarData.filter(p => p.locked).length;

  const visiblePhotos = allPhotos.filter(p => {
    if (photoFilter === 'selected') return selected.has(p.id);
    if (photoFilter === 'excluded') return isExcluded(p.name, excluded);
    return true;
  });

  // ── RENDER ────────────────────────────────────────────────────────────
  const G = { gold: '#D4A017', green: '#2D5A27', cream: '#FFF8E7', border: '#E8E0D0', gray: '#666' };

  // Not connected
  if (!accessToken) return (
    <div style={{ minHeight: '100vh', background: G.cream, fontFamily: "'Nunito Sans', sans-serif" }}>
      <div style={{ background: G.green, padding: '1.5rem 2rem' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", color: G.gold, fontSize: '1.6rem', fontWeight: 600 }}>🌻 Sunflower by Eva</div>
        <div style={{ color: '#A8BDA0', fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 2 }}>Content Calendar Builder</div>
      </div>
      <div style={{ maxWidth: 520, margin: '4rem auto', padding: '0 1.5rem', textAlign: 'center' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.8rem', color: G.green, marginBottom: '0.5rem' }}>Connect Your Google Drive</div>
        <div style={{ color: G.gray, fontSize: '0.9rem', marginBottom: '2rem', lineHeight: 1.6 }}>Authenticate once to give this app read-only access to your photo library.</div>
        <div style={{ background: '#EEF4ED', borderRadius: 12, padding: '1rem 1.5rem', marginBottom: '1.5rem', textAlign: 'left' }}>
          {['Read-only access to your Google Drive','Browse folders and view photo thumbnails','No uploads, no deletions, no changes'].map(t => (
            <div key={t} style={{ fontSize: '0.82rem', color: G.green, display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>🌿 {t}</div>
          ))}
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ fontSize: '0.82rem', fontWeight: 600, color: G.gray, display: 'block', marginBottom: 6 }}>Google OAuth Client ID</label>
          <input type="text" value={clientId} onChange={e => setClientId(e.target.value)} placeholder="your-client-id.apps.googleusercontent.com" style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${G.border}`, borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: G.cream, marginBottom: 8, boxSizing: 'border-box' }} />
          <button onClick={handleConnect} style={{ ...btnStyle('primary'), width: '100%', justifyContent: 'center', padding: '12px' }}>🌻 Connect Drive</button>
        </div>
        <button onClick={() => setShowTokenInput(t => !t)} style={{ ...btnStyle('outline'), fontSize: '0.78rem' }}>Use access token directly</button>
        {showTokenInput && (
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <input type="text" value={tokenInput} onChange={e => setTokenInput(e.target.value)} placeholder="Paste access token..." style={{ flex: 1, padding: '10px 14px', border: `1.5px solid ${G.border}`, borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: G.cream }} />
            <button onClick={handleTokenConnect} style={btnStyle('primary')}>Connect</button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: G.cream, fontFamily: "'Nunito Sans', sans-serif", paddingBottom: activePost ? '20rem' : '2rem' }}>
      {/* Header */}
      <div style={{ background: G.green, padding: '1.5rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div>
          <div style={{ fontFamily: "'Cormorant Garamond', serif", color: G.gold, fontSize: '1.6rem', fontWeight: 600 }}>🌻 Sunflower by Eva</div>
          <div style={{ color: '#A8BDA0', fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 2 }}>Content Calendar Builder</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.1)', borderRadius: 20, padding: '6px 14px', fontSize: '0.78rem', color: '#fff' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#6FCF97' }}></div>
          Drive connected
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem' }}>

        {/* Step 1: Find Folder */}
        <Section title="1" heading="Select Your Content Folder">
          <p style={{ fontSize: '0.85rem', color: G.gray, marginBottom: '1rem' }}>Enter your Google Drive folder name containing the Sunflower gallery.</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <input type="text" value={folderName} onChange={e => setFolderName(e.target.value)} placeholder="Folder name..." style={inputStyle} />
            <button onClick={findFolder} style={btnStyle('primary')}>🔍 Find Folder</button>
          </div>
          {folderStatus && (
            <div style={{ marginTop: 10, ...(folderStatus.type === 'error' ? alertStyle('error') : folderStatus.type === 'success' ? alertStyle('success') : alertStyle('info')) }}>
              {folderStatus.msg}
              {folderStatus.type === 'success' && (
                <button onClick={loadPhotos} style={{ ...btnStyle('primary'), marginLeft: 12, padding: '6px 14px', fontSize: '0.78rem' }}>Load Photos →</button>
              )}
            </div>
          )}
          {loadProgress > 0 && loadProgress < 100 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ height: 6, background: G.border, borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ height: '100%', background: G.gold, borderRadius: 4, width: `${loadProgress}%`, transition: 'width 0.3s' }} />
              </div>
              <div style={{ fontSize: '0.75rem', color: G.gray, marginTop: 4 }}>{loadStatus}</div>
            </div>
          )}
          {allPhotos.length > 0 && <div style={{ ...alertStyle('success'), marginTop: 10 }}>✓ {allPhotos.length} photos loaded</div>}
        </Section>

        {/* Step 2: Exclusions */}
        {allPhotos.length > 0 && (
          <Section title="2" heading="Exclusion List">
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Excluded Folders</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {[...excludedFolders].map(f => (
                  <span key={f} style={tagStyle('green')}>📁 {f} <button onClick={() => setExcludedFolders(prev => { const n = new Set(prev); n.delete(f); return n; })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E67E22', marginLeft: 4 }}>×</button></span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="text" value={folderExclInput} onChange={e => setFolderExclInput(e.target.value)} placeholder="Add folder to exclude..." style={{ ...inputStyle, flex: 1 }} />
                <button onClick={() => { if (folderExclInput.trim()) { setExcludedFolders(prev => new Set([...prev, folderExclInput.trim()])); setFolderExclInput(''); }}} style={btnStyle('secondary')}>+ Add</button>
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Excluded Files ({excluded.size})</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8, maxHeight: 100, overflowY: 'auto' }}>
                {[...excluded].map(f => (
                  <span key={f} style={tagStyle('gold')}>{f} <button onClick={() => setExcluded(prev => { const n = new Set(prev); n.delete(f); return n; })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E67E22', marginLeft: 4 }}>×</button></span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="text" value={exclInput} onChange={e => setExclInput(e.target.value)} placeholder="Add filename to exclude..." style={{ ...inputStyle, flex: 1 }} />
                <button onClick={() => { if (exclInput.trim()) { setExcluded(prev => new Set([...prev, exclInput.trim()])); setExclInput(''); }}} style={btnStyle('secondary')}>+ Add</button>
              </div>
            </div>
          </Section>
        )}

        {/* Step 3: Browse & Select */}
        {allPhotos.length > 0 && (
          <Section title="3" heading="Browse & Select Photos">
            <div style={{ display: 'flex', gap: 4, borderBottom: `1.5px solid ${G.border}`, marginBottom: '1rem' }}>
              {[['all','All Photos'],['selected',`Selected (${selected.size})`],['excluded','Excluded']].map(([v,l]) => (
                <button key={v} onClick={() => setPhotoFilter(v)} style={{ padding: '8px 18px', fontSize: '0.82rem', fontWeight: 600, background: 'none', border: 'none', borderBottom: photoFilter === v ? `2px solid ${G.gold}` : '2px solid transparent', color: photoFilter === v ? G.green : G.gray, cursor: 'pointer', fontFamily: 'inherit', marginBottom: -1.5 }}>{l}</button>
              ))}
            </div>
            <div style={{ fontSize: '0.75rem', color: G.gray, marginBottom: 8 }}>Click to select · Hover for exclude option</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px,1fr))', gap: 8, maxHeight: 400, overflowY: 'auto' }}>
              {visiblePhotos.map(photo => {
                const excl = isExcluded(photo.name, excluded);
                const sel = selected.has(photo.id);
                const baseName = photo.name?.replace(/\.[^.]+$/, '');
                return (
                  <div
                    key={photo.id}
                    className="photo-card-hover"
                    onClick={() => { if (!excl) setSelected(prev => { const n = new Set(prev); sel ? n.delete(photo.id) : n.add(photo.id); return n; }); }}
                    style={{ position: 'relative', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', cursor: excl ? 'not-allowed' : 'pointer', border: sel ? `2px solid ${G.gold}` : `2px solid ${G.border}`, background: '#F5F5F0', opacity: excl ? 0.35 : 1 }}
                  >
                    {photo.thumbnailLink
                      ? <img src={photo.thumbnailLink.replace('=s220','=s400')} alt={photo.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                      : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>{photo.mimeType?.includes('video') ? '🎬' : '🖼'}</div>
                    }
                    {/* Selected checkmark */}
                    {sel && !excl && (
                      <div style={{ position: 'absolute', top: 5, right: 5, background: G.gold, color: '#fff', width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 700, zIndex: 3 }}>✓</div>
                    )}
                    {/* Excluded overlay */}
                    {excl && (
                      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3 }}>
                        <span style={{ background: '#E67E22', color: '#fff', fontSize: '0.6rem', fontWeight: 700, padding: '3px 8px', borderRadius: 10, textTransform: 'uppercase' }}>Excluded</span>
                      </div>
                    )}
                    {/* Exclude button — shows on hover via CSS class, hidden when already excluded */}
                    {!excl && (
                      <button
                        className="exclude-btn"
                        onClick={e => {
                          e.stopPropagation(); // don't trigger select
                          const base = photo.name?.replace(/\.[^.]+$/, '');
                          setExcluded(prev => new Set([...prev, base]));
                          // Also deselect it if it was selected
                          setSelected(prev => { const n = new Set(prev); n.delete(photo.id); return n; });
                          showToast(`Excluded: ${base}`);
                        }}
                        title="Exclude this photo"
                        style={{
                          position: 'absolute', top: 5, left: 5,
                          background: 'rgba(0,0,0,0.72)', color: '#fff',
                          border: 'none', borderRadius: 6,
                          fontSize: '0.6rem', fontWeight: 700,
                          padding: '3px 7px', cursor: 'pointer',
                          zIndex: 4, opacity: 0,
                          transition: 'opacity 0.15s',
                          textTransform: 'uppercase', letterSpacing: '0.04em'
                        }}
                      >✕ Exclude</button>
                    )}
                    {/* Un-exclude button for already-excluded photos */}
                    {excl && (
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          const base = photo.name?.replace(/\.[^.]+$/, '');
                          setExcluded(prev => { const n = new Set(prev); n.delete(base); return n; });
                          showToast(`Removed from exclusions: ${base}`);
                        }}
                        title="Remove from exclusions"
                        style={{
                          position: 'absolute', bottom: 5, left: '50%', transform: 'translateX(-50%)',
                          background: '#2D5A27', color: '#fff',
                          border: 'none', borderRadius: 6,
                          fontSize: '0.6rem', fontWeight: 700,
                          padding: '3px 8px', cursor: 'pointer',
                          zIndex: 5, whiteSpace: 'nowrap',
                          textTransform: 'uppercase', letterSpacing: '0.04em'
                        }}
                      >↩ Un-exclude</button>
                    )}
                    {/* Filename label */}
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent,rgba(0,0,0,0.65))', color: '#fff', fontSize: '0.55rem', padding: '14px 4px 4px', wordBreak: 'break-all', zIndex: 2 }}>
                      {baseName?.substring(0,25)}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <button onClick={buildCalendar} disabled={selected.size === 0 || generating} style={{ ...btnStyle('primary'), opacity: (selected.size === 0 || generating) ? 0.5 : 1 }}>🌻 {generating ? genStatus : 'Build Calendar'}</button>
              <button onClick={() => setSelected(new Set(allPhotos.filter(p => !isExcluded(p.name, excluded)).map(p => p.id)))} style={btnStyle('secondary')}>Select All</button>
              <button onClick={() => setSelected(new Set())} style={btnStyle('outline')}>Clear</button>
              <span style={{ fontSize: '0.8rem', color: G.gray, marginLeft: 'auto' }}>{selected.size} selected</span>
            </div>
          </Section>
        )}

        {/* Step 3.5: Settings */}
        {allPhotos.length > 0 && (
          <Section title="3.5" heading="Calendar Settings">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: '1rem', marginBottom: '1rem' }}>
              {[
                ['Start Date', <input type="date" key="sd" value={startDate} onChange={e => setStartDate(e.target.value)} style={selectStyle} />],
                ['Duration', <select key="dur" value={duration} onChange={e => setDuration(e.target.value)} style={selectStyle}><option value={30}>30 days</option><option value={60}>60 days</option><option value={90}>90 days</option></select>],
                ['Posts Per Week', <select key="freq" value={freq} onChange={e => setFreq(e.target.value)} style={selectStyle}><option value={2}>2x / week</option><option value={3}>3x / week</option><option value={4}>4x / week</option><option value={5}>5x / week</option></select>],
                ['Post Type Mix', <select key="mix" value={mix} onChange={e => setMix(e.target.value)} style={selectStyle}><option value="balanced">Balanced</option><option value="feed-heavy">Feed Heavy</option><option value="reels-heavy">Reels Heavy</option><option value="feed-only">Feed Only</option></select>],
                ['Caption Length', <select key="cl" value={captionLength} onChange={e => setCaptionLength(e.target.value)} style={selectStyle}><option value="short">Short & punchy</option><option value="any">Any length</option><option value="long">Longer & detailed</option></select>],
              ].map(([label, input]) => (
                <div key={label}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>{label}</label>
                  {input}
                </div>
              ))}
            </div>
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Content Pillars</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {PILLARS.map(p => (
                  <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer', background: activePillars.includes(p.id) ? p.bg : '#F5F5F0', padding: '6px 12px', borderRadius: 20, border: `1px solid ${activePillars.includes(p.id) ? p.color + '60' : G.border}`, color: activePillars.includes(p.id) ? p.color : G.gray, fontWeight: 600, transition: 'all 0.15s' }}>
                    <input type="checkbox" checked={activePillars.includes(p.id)} onChange={e => setActivePillars(prev => e.target.checked ? [...prev, p.id] : prev.filter(x => x !== p.id))} style={{ display: 'none' }} />
                    {activePillars.includes(p.id) ? '✓ ' : ''}{p.label}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Milestone Dates</div>
              {milestones.map((m, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#FFF8F0', border: '1px solid #FFDCA8', borderRadius: 8, padding: '6px 12px', marginBottom: 6, fontSize: '0.8rem', color: '#E67E22', fontWeight: 600 }}>
                  📅 {m.date} — {m.label}
                  <button onClick={() => setMilestones(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E67E22', marginLeft: 'auto' }}>×</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="date" value={milestoneDate} onChange={e => setMilestoneDate(e.target.value)} style={{ ...selectStyle, flex: '0 0 auto' }} />
                <input type="text" value={milestoneLabel} onChange={e => setMilestoneLabel(e.target.value)} placeholder="Label (e.g. Cannabis Fest)" style={{ ...inputStyle, flex: 1 }} />
                <button onClick={() => { if (milestoneDate && milestoneLabel) { setMilestones(prev => [...prev, { date: milestoneDate, label: milestoneLabel }]); setMilestoneDate(''); setMilestoneLabel(''); }}} style={btnStyle('secondary')}>+ Add</button>
              </div>
            </div>
          </Section>
        )}

        {/* Step 4: Calendar */}
        {calendarData.length > 0 && (
          <Section title="4" heading="Content Calendar">
            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px,1fr))', gap: 10, marginBottom: '1.5rem' }}>
              {[
                ['Total', calendarData.length],
                ['Feed', calendarData.filter(p => p.type === 'Feed Photo').length],
                ['Reels', calendarData.filter(p => p.type === 'Reel').length],
                ['Stories', calendarData.filter(p => p.type === 'Story').length],
                [`${approvedCount}/${calendarData.length} 🔒`, 'Approved', true],
              ].map(([num, label, isApproved]) => (
                <div key={label || num} style={{ background: isApproved && approvedCount > 0 ? '#E8F5E9' : '#F5F5F0', borderRadius: 8, padding: '12px 14px', textAlign: 'center' }}>
                  <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.8rem', fontWeight: 600, color: isApproved && approvedCount > 0 ? G.green : G.green, lineHeight: 1 }}>{isApproved ? `${approvedCount}/${calendarData.length}` : num}</div>
                  <div style={{ fontSize: '0.7rem', color: G.gray, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 4 }}>{isApproved ? '🔒 Approved' : label}</div>
                </div>
              ))}
            </div>

            {/* Actions bar */}
            <div style={{ background: '#FDF6DC', border: '1px solid #F5E6B8', borderRadius: 10, padding: '14px 16px', marginBottom: '1.5rem', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.82rem', color: '#7a5800', fontWeight: 600 }}>🌻 Refine:</span>
              <button onClick={buildCalendar} style={btnStyle('secondary')}>Regenerate (keep approved)</button>
              <button onClick={() => { setCalendarData(prev => { const pl = buildClusterPlaylist(allPhotos.filter(p => selected.has(p.id) && !isExcluded(p.name, excluded))); let pi = 0; return prev.map(p => { if (p.locked) return p; const photo = pl[pi++ % pl.length]; return { ...p, photo, photoName: photo?.name || 'TBD', photoThumb: photo?.thumbnailLink || null }; }); }); showToast('🌻 Photos re-sorted by brand fit'); }} style={btnStyle('outline')}>🌻 Re-sort Photos</button>
              <button onClick={() => { localStorage.removeItem('sfx_calendar_v2'); setCalendarData([]); setActivePostId(null); showToast('Calendar cleared'); }} style={{ ...btnStyle('outline'), marginLeft: 'auto', color: G.gray, borderColor: G.border }}>🗑 Clear</button>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, borderBottom: `1.5px solid ${G.border}`, marginBottom: '1rem' }}>
              {[['grid','Calendar View'],['list','List View']].map(([v,l]) => (
                <button key={v} onClick={() => setCalView(v)} style={{ padding: '8px 18px', fontSize: '0.82rem', fontWeight: 600, background: 'none', border: 'none', borderBottom: calView === v ? `2px solid ${G.gold}` : '2px solid transparent', color: calView === v ? G.green : G.gray, cursor: 'pointer', fontFamily: 'inherit', marginBottom: -1.5 }}>{l}</button>
              ))}
            </div>

            {/* Grid view */}
            {calView === 'grid' && (() => {
              const weeks = {};
              for (const post of calendarData) {
                const ws = new Date(post.date); ws.setDate(post.date.getDate() - post.date.getDay());
                const key = ws.toISOString().slice(0,10);
                if (!weeks[key]) weeks[key] = { label: `Week of ${ws.toLocaleDateString('en-US',{month:'short',day:'numeric'})}`, posts: [] };
                weeks[key].posts.push(post);
              }
              return (
                <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 1fr 1fr', gap: 1, background: G.border, border: `1px solid ${G.border}`, borderRadius: 12, overflow: 'hidden' }}>
                  {['Week','Post 1','Post 2','Post 3'].map(h => (
                    <div key={h} style={{ background: G.green, color: '#fff', padding: 10, fontSize: '0.75rem', fontWeight: 600, textAlign: 'center', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{h}</div>
                  ))}
                  {Object.entries(weeks).slice(0,13).map(([key, week]) => (
                    <>
                      <div key={key + 'l'} style={{ background: '#EEF4ED', color: G.green, fontSize: '0.7rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8, textAlign: 'center', letterSpacing: '0.04em' }}>{week.label}</div>
                      {[0,1,2].map(i => {
                        const post = week.posts[i];
                        if (!post) return <div key={key+i} style={{ background: '#fff', padding: 10, minHeight: 80 }} />;
                        const pillar = PILLARS.find(p => p.id === post.pillar);
                        const typeColor = post.type === 'Story' ? '#C27C5B' : post.type === 'Reel' ? G.green : G.gold;
                        return (
                          <div key={post.id} style={{ background: '#fff', padding: 10, minHeight: 80 }}>
                            <div style={{ fontSize: '0.7rem', color: G.gray, marginBottom: 5, fontWeight: 600 }}>
                              {post.dateStr}{post.milestone ? ` · ${post.milestone}` : ''}
                            </div>
                            <div
                              onClick={() => setActivePostId(post.id === activePostId ? null : post.id)}
                              style={{ background: pillar?.bg || '#FDF6DC', borderLeft: `3px solid ${typeColor}`, borderRadius: '0 6px 6px 0', padding: '6px 8px', cursor: 'pointer', transition: 'opacity 0.15s', boxShadow: post.locked ? `inset 0 0 0 1.5px ${G.green}` : 'none' }}
                            >
                              <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: G.gray, marginBottom: 2 }}>{post.locked ? '🔒 ' : ''}{post.type}</div>
                              <div style={{ fontWeight: 600, fontSize: '0.7rem', color: G.green, marginBottom: 2 }}>{post.photoName?.replace(/\.[^.]+$/,'').substring(0,28)}</div>
                              <div style={{ fontSize: '0.6rem', color: pillar?.color }}>{pillar?.label}</div>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  ))}
                </div>
              );
            })()}

            {/* List view */}
            {calView === 'list' && (
              <div>
                {(() => {
                  let month = '';
                  return calendarData.map(post => {
                    const m = post.date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                    const showMonth = m !== month;
                    if (showMonth) month = m;
                    return (
                      <div key={post.id}>
                        {showMonth && <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.1rem', color: G.green, fontWeight: 600, padding: '1rem 0 0.5rem', borderTop: `1px solid ${G.border}`, marginTop: '0.5rem' }}>{m}</div>}
                        <div onClick={() => setActivePostId(post.id === activePostId ? null : post.id)} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderBottom: `1px solid ${G.border}`, cursor: 'pointer' }}>
                          {post.photoThumb ? <img src={post.photoThumb} style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} alt="" /> : <div style={{ width: 52, height: 52, background: '#FDF6DC', borderRadius: 6, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>🌻</div>}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: G.gray }}>{post.dateStr}</span>
                              <span style={{ background: '#EEF4ED', color: G.green, borderRadius: 10, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700 }}>{post.type}</span>
                              <PillarChip pillarId={post.pillar} small />
                              {post.locked && <span style={{ background: '#E8F5E9', color: G.green, borderRadius: 10, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700 }}>🔒</span>}
                            </div>
                            <div style={{ fontSize: '0.82rem', color: G.green, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{post.caption?.substring(0,90)}...</div>
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {/* Exports */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: '1.5rem' }}>
              <button onClick={exportCSV} style={btnStyle('primary')}>⬇ Export for Later</button>
              <button onClick={exportFullCSV} style={btnStyle('secondary')}>⬇ Full CSV</button>
              <button onClick={copyAllCaptions} style={btnStyle('outline')}>📋 Copy All Captions</button>
            </div>

            {/* Later integration */}
            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: G.green, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>📅 Schedule with Later</div>
              {[
                ['📲', 'Later — Recommended', 'Export the "Later CSV" → go to later.com → Posts → Import → upload. Your dates, captions, and hashtags pre-populate.', 'https://later.com'],
                ['📊', 'Meta Business Suite — Free', 'Free direct scheduling to Instagram. No CSV import — copy captions manually.', 'https://business.facebook.com'],
                ['🌿', 'Planoly — Visual Grid', 'Strong visual grid planner for aesthetic brands. Accepts CSV similar to Later.', 'https://www.planoly.com'],
              ].map(([icon, name, desc, url]) => (
                <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#fff', border: `1px solid ${G.border}`, borderRadius: 10, padding: '14px 16px', marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '1.4rem' }}>{icon}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: G.green }}>{name}</div>
                    <div style={{ fontSize: '0.75rem', color: G.gray, marginTop: 2 }}>{desc}</div>
                  </div>
                  <a href={url} target="_blank" rel="noopener noreferrer" style={{ ...btnStyle('outline'), textDecoration: 'none', fontSize: '0.78rem' }}>Open →</a>
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>

      {/* Post Detail Panel (fixed bottom overlay) */}
      {activePost && (
        <PostDetailPanel
          key={activePost.id}
          post={activePost}
          onSwap={() => setSwapPostId(activePost.id)}
          onLock={() => handleLock(activePost.id)}
          onRegen={(note) => handleRegen(activePost.id, note)}
          onCaptionEdit={(text) => handleCaptionEdit(activePost.id, text)}
          onCopy={() => handleCopy(activePost.id)}
          onClose={() => setActivePostId(null)}
        />
      )}

      {/* Swap Modal */}
      {swapPostId && swapPost && (
        <SwapModal
          post={swapPost}
          allPhotos={allPhotos}
          excluded={excluded}
          onConfirm={handleSwapConfirm}
          onClose={() => setSwapPostId(null)}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}

// ── SMALL COMPONENTS ──────────────────────────────────────────────────
function Section({ title, heading, children }) {
  return (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #E8E0D0', padding: '2rem', marginBottom: '1.5rem', boxShadow: '0 2px 20px rgba(212,160,23,0.08)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
        <div style={{ background: '#2D5A27', color: '#D4A017', width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 600, flexShrink: 0 }}>{title}</div>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.3rem', color: '#2D5A27', fontWeight: 600 }}>{heading}</div>
      </div>
      {children}
    </div>
  );
}

const inputStyle = { padding: '10px 14px', border: '1.5px solid #E8E0D0', borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: '#FFF8E7', outline: 'none', flex: 1, minWidth: 200 };
const selectStyle = { width: '100%', padding: '10px 14px', border: '1.5px solid #E8E0D0', borderRadius: 8, fontSize: '0.85rem', fontFamily: 'inherit', background: '#FFF8E7' };

function alertStyle(type) {
  if (type === 'error') return { background: '#FEE', borderLeft: '3px solid #e53e3e', color: '#c53030', borderRadius: 8, padding: '10px 14px', fontSize: '0.82rem', lineHeight: 1.5 };
  if (type === 'success') return { background: '#EEF4ED', borderLeft: '3px solid #2D5A27', color: '#2D5A27', borderRadius: 8, padding: '10px 14px', fontSize: '0.82rem', lineHeight: 1.5 };
  return { background: '#FDF6DC', borderLeft: '3px solid #D4A017', color: '#7a5800', borderRadius: 8, padding: '10px 14px', fontSize: '0.82rem', lineHeight: 1.5 };
}

function tagStyle(color) {
  const colors = { gold: { bg: '#FDF6DC', border: '#F5E6B8', text: '#7a5800' }, green: { bg: '#EEF4ED', border: '#A8BDA0', text: '#2D5A27' } };
  const c = colors[color] || colors.gold;
  return { display: 'inline-flex', alignItems: 'center', background: c.bg, border: `1px solid ${c.border}`, color: c.text, borderRadius: 20, padding: '4px 12px', fontSize: '0.75rem', fontWeight: 600 };
}
