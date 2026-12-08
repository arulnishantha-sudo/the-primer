import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, Atom, BookOpen, Check, ChevronDown, ChevronRight,
  CircleHelp, Clock3, Compass, Flame, Headphones, History, LogOut, Menu, Mic, MoreHorizontal,
  Pause, Play, Plus, Search, Send, Sparkles, SquarePen, Star, Target, Trash2, Trophy, Volume2,
  X, Zap
} from 'lucide-react';
import { api, post, type Message, type Note, type Progress, type Question, type Quiz, type QuizResult, type Subject, type User } from './api';

type Screen = 'universe' | 'soul' | 'arena' | 'memory' | 'growth';
type LearningMode = 'explore' | 'focus' | 'revision' | 'challenge';
type AuthMode = 'login' | 'register';
type Discovery = { title: string; text: string; subject: string };
type Recognition = { lang: string; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type RecognitionConstructor = new () => Recognition;

const modes: { id: LearningMode; label: string; detail: string }[] = [
  { id: 'explore', label: 'Explore', detail: 'Follow your curiosity' },
  { id: 'focus', label: 'Focus', detail: 'One idea, no noise' },
  { id: 'revision', label: 'Revision', detail: 'Bring it back to mind' },
  { id: 'challenge', label: 'Challenge', detail: 'Stretch your thinking' }
];

const screenLabels: Record<Screen, string> = {
  universe: 'Knowledge galaxy', soul: 'SOUL companion', arena: 'Mind arena', memory: 'Memory lab', growth: 'Growth constellation'
};

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  useEffect(() => {
    api<{ user: User | null }>('/api/auth/me').then(({ user: current }) => { if (current) setUser(current); }).catch(() => {}).finally(() => setChecking(false));
    const handler = (event: Event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function logout() {
    await post('/api/auth/logout').catch(() => undefined);
    setUser(null);
  }

  if (checking) return <div className="boot-screen"><div className="soul-orb boot-orb" /><span>Opening your universe</span></div>;
  if (!user) return <Welcome onAuthenticated={setUser} />;
  return <LearningApp user={user} onLogout={logout} installPrompt={installPrompt} />;
}

function Welcome({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [dialog, setDialog] = useState<AuthMode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    setLoading(true); setError('');
    try {
      const { user } = await post<{ user: User }>(`/api/auth/${dialog === 'register' ? 'register' : 'login'}`, {
        email, password, ...(dialog === 'register' ? { name, grade } : {})
      });
      onAuthenticated(user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.');
    } finally { setLoading(false); }
  }

  return (
    <main className="welcome">
      <div className="cosmos-grid" aria-hidden="true" />
      <div className="welcome-stars" aria-hidden="true">{Array.from({ length: 36 }, (_, index) => <i key={index} style={{ '--i': index } as React.CSSProperties} />)}</div>
      <nav className="welcome-nav">
        <Brand />
        <div className="welcome-nav-right"><span className="online-dot" /> A new kind of learning</div>
      </nav>
      <section className="welcome-hero">
        <div className="welcome-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A universe built around you</div>
          <h1>Your mind.<br /><span>Your universe.</span></h1>
          <p className="welcome-tagline">Your Mind. Your Universe. Your AI.</p>
          <p className="welcome-description">The best learning feels like someone is right there with you. Meet SOUL — a patient, personal learning companion for every curious mind.</p>
          <button className="button button-primary enter-button" onClick={() => setDialog('register')}>
            Enter your universe <ArrowRight size={17} />
          </button>
          <p className="welcome-signin">Already have an account? <button onClick={() => setDialog('login')}>Sign in</button></p>
          <div className="welcome-proof"><div className="proof-avatar">✦</div><span>Curiosity, guided by you.</span><span className="proof-separator">·</span><span>Made for every learner</span></div>
        </div>
        <div className="hero-art" aria-label="An illustration of SOUL, your glowing AI learning companion">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
          <span className="orbit-point point-one" /><span className="orbit-point point-two" /><span className="orbit-point point-three" />
          <div className="hero-orb-wrap"><div className="soul-orb hero-orb"><span /></div></div>
          <div className="hero-caption"><span className="caption-pulse" /> SOUL <span>your learning companion</span></div>
          <div className="floating-label label-top"><Sparkles size={14} /> A question can change everything</div>
          <div className="floating-label label-bottom"><span className="mini-star">✦</span> Learn at your own rhythm</div>
        </div>
      </section>
      <footer className="welcome-footer"><span>THE PRIMER <span className="footer-dot">·</span> PERSONAL LEARNING, REIMAGINED</span><span>01 — A universe of your own</span></footer>
      {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="auth-modal">
          <button className="icon-button modal-close" onClick={() => setDialog(null)} aria-label="Close sign in"><X size={18} /></button>
          <div className="auth-orb"><div className="soul-orb" /></div>
          <div className="eyebrow centered-eyebrow"><span className="eyebrow-line" /> YOUR UNIVERSE AWAITS</div>
          <h2>{dialog === 'register' ? 'Begin with wonder.' : 'Welcome back.'}</h2>
          <p className="muted">{dialog === 'register' ? 'A universe of learning, made for you.' : 'Your next big idea is waiting.'}</p>
          <form onSubmit={submit} className="auth-form">
            {dialog === 'register' && <>
              <label>Your name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we call you?" required maxLength={70} /></label>
              <label>School level <select value={grade} onChange={(event) => setGrade(event.target.value)}><option value="">Choose if you like</option><option>Primary</option><option>Middle school</option><option>High school</option><option>College</option><option>Independent learner</option></select></label>
            </>}
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
            <label>Password<input type="password" autoComplete={dialog === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={dialog === 'register' ? 'At least 8 characters' : 'Your password'} minLength={8} required /></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-primary auth-submit" type="submit" disabled={loading}>{loading ? <span className="spinner" /> : null}{loading ? 'Opening your universe…' : dialog === 'register' ? 'Create your account' : 'Sign in'} <ArrowRight size={16} /></button>
          </form>
          <p className="auth-switch">{dialog === 'register' ? 'Already have a universe?' : 'New to THE PRIMER?'} <button onClick={() => { setDialog(dialog === 'register' ? 'login' : 'register'); setError(''); }}> {dialog === 'register' ? 'Sign in' : 'Create an account'}</button></p>
          <p className="privacy-note">Your learning space is private and belongs to you.</p>
        </section>
      </div>}
    </main>
  );
}

function Brand() {
  return <div className="brand"><div className="brand-mark"><span /></div><span>THE PRIMER</span></div>;
}

function LearningApp({ user, onLogout, installPrompt }: { user: User; onLogout: () => void; installPrompt: Event | null }) {
  const [screen, setScreen] = useState<Screen>('universe');
  const [mode, setMode] = useState<LearningMode>('explore');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [discovery, setDiscovery] = useState<Discovery | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<{ subject: Subject; topic: Subject['topics'][number] } | null>(null);
  const [soulContext, setSoulContext] = useState<{ subject: string; topic: string } | null>(null);
  const [challengeContext, setChallengeContext] = useState<{ subject: string; topic: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [installing, setInstalling] = useState(false);

  const refreshProgress = useCallback(async () => {
    const next = await api<Progress>('/api/progress');
    setProgress(next);
  }, []);
  useEffect(() => {
    Promise.all([
      api<{ subjects: Subject[] }>('/api/subjects'),
      api<Progress>('/api/progress'),
      api<{ discovery: Discovery }>('/api/discovery')
    ]).then(([curriculum, currentProgress, daily]) => {
      setSubjects(curriculum.subjects); setProgress(currentProgress); setDiscovery(daily.discovery);
    }).catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Could not load your learning universe.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function completeTopic(subject: Subject, topic: Subject['topics'][number]) {
    try {
      await post('/api/progress', { subject: subject.id, topic: topic.id, kind: 'topic_complete' });
      await refreshProgress();
      setNotice(`${topic.name} has found its place in your constellation.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not update your progress.'); }
  }

  const recordStudyMinute = useCallback(async (subject: string, topic: string) => {
    await post('/api/progress', { subject, topic, kind: 'study', minutes: 1 });
    await refreshProgress();
  }, [refreshProgress]);

  async function installApp() {
    if (!installPrompt) return;
    setInstalling(true);
    const prompt = installPrompt as Event & { prompt?: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
    await prompt.prompt?.();
    await prompt.userChoice?.catch(() => undefined);
    setInstalling(false);
  }

  const isComplete = (subject: string, topic: string) => Boolean(progress?.completed.some((item) => item.subject === subject && item.topic === topic));

  return (
    <div className="app-shell">
      <div className="app-space" aria-hidden="true"><div className="space-glow" /><div className="space-grain" /></div>
      <header className="topbar">
        <Brand />
        <div className="topbar-center"><span className="welcome-back">A GOOD DAY TO BE CURIOUS,</span><span>{user.name.split(' ')[0].toUpperCase()} <span className="topbar-spark">✦</span></span></div>
        <div className="topbar-actions">
          {installPrompt && <button className="install-button" onClick={installApp} disabled={installing}><ArrowDown size={14} /> {installing ? 'One moment' : 'Install app'}</button>}
          <button className="streak-chip" onClick={() => setScreen('growth')} aria-label={`${progress?.streak || 0} day learning streak`}><Flame size={15} /><span>{progress?.streak || 0}</span></button>
          <button className="profile-button" onClick={() => setShowProfile(!showProfile)} aria-label="Open profile">{user.name.trim().charAt(0).toUpperCase()}<span className="profile-online" /></button>
          {showProfile && <div className="profile-popover"><strong>{user.name}</strong><span>{user.email}</span><button onClick={onLogout}><LogOut size={15} /> Sign out</button></div>}
          <button className="mobile-menu icon-button" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation"><Menu size={19} /></button>
        </div>
      </header>
      <nav className={`experience-nav ${mobileNav ? 'nav-open' : ''}`} aria-label="Learning spaces">
        <div className="nav-rail">
          {([
            ['universe', Compass, 'Explore'],
            ['soul', Sparkles, 'SOUL'],
            ['arena', Target, 'Mind arena'],
            ['memory', BookOpen, 'Memory lab'],
            ['growth', Activity, 'Your growth']
          ] as const).map(([id, Icon, label]) => <button key={id} onClick={() => { setScreen(id); setSelectedTopic(null); setMobileNav(false); }} className={`nav-item ${screen === id ? 'active' : ''}`} aria-current={screen === id ? 'page' : undefined}>
            <Icon size={16} strokeWidth={1.8} /><span>{label}</span>{screen === id && <i />}
          </button>)}
          <div className="nav-spacer" />
          <button className="nav-mode" onClick={() => setMenuOpen(!menuOpen)}><span className="mode-icon"><Zap size={14} /></span><span><small>LEARNING MODE</small><strong>{modes.find((item) => item.id === mode)?.label}</strong></span><ChevronDown size={14} /></button>
          {menuOpen && <div className="mode-menu">{modes.map((item) => <button key={item.id} className={item.id === mode ? 'selected' : ''} onClick={() => { setMode(item.id); setMenuOpen(false); }}><span>{item.label}</span><small>{item.detail}</small>{item.id === mode && <Check size={14} />}</button>)}</div>}
          <div className="nav-bottom-note"><span className="tiny-orbit">✦</span><span>Keep wondering.<br /><b>Keep becoming.</b></span></div>
        </div>
      </nav>
      <main className="main-content">
        {loading ? <LoadingState /> : <>
          {screen === 'universe' && <Universe user={user} subjects={subjects} progress={progress} discovery={discovery} isComplete={isComplete} onTopic={setSelectedTopic} onNavigate={setScreen} />}
          {screen === 'soul' && <Soul user={user} subjects={subjects} mode={mode} initialContext={soulContext} />}
          {screen === 'arena' && <Arena subjects={subjects} onProgress={refreshProgress} initialContext={challengeContext} />}
          {screen === 'memory' && <Memory subjects={subjects} />}
          {screen === 'growth' && <Growth progress={progress} subjects={subjects} isComplete={isComplete} onTopic={(subject, topic) => { setSelectedTopic({ subject, topic }); setScreen('universe'); }} />}
        </>}
      </main>
      {selectedTopic && <TopicDialog subject={selectedTopic.subject} topic={selectedTopic.topic} complete={isComplete(selectedTopic.subject.id, selectedTopic.topic.id)} mode={mode} onClose={() => setSelectedTopic(null)} onComplete={() => completeTopic(selectedTopic.subject, selectedTopic.topic)} onStudyMinute={recordStudyMinute} onAsk={() => { setSoulContext({ subject: selectedTopic.subject.id, topic: selectedTopic.topic.id }); setScreen('soul'); setSelectedTopic(null); }} onChallenge={() => { setChallengeContext({ subject: selectedTopic.subject.id, topic: selectedTopic.topic.id }); setScreen('arena'); setSelectedTopic(null); }} />}
      {notice && <div className="toast" role="status"><Sparkles size={16} /> {notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={14} /></button></div>}
      <footer className="app-footer"><span>THE PRIMER <span className="footer-dot">·</span> A LITTLE MORE YOU, EVERY DAY</span><span>{screenLabels[screen]}</span></footer>
    </div>
  );
}

function LoadingState() {
  return <div className="loading-view"><div className="soul-orb loading-orb" /><div className="skeleton-line" /><div className="skeleton-line short" /><div className="skeleton-orbits"><span /><span /><span /></div></div>;
}

function Universe({ user, subjects, progress, discovery, isComplete, onTopic, onNavigate }: {
  user: User; subjects: Subject[]; progress: Progress | null; discovery: Discovery | null;
  isComplete: (subject: string, topic: string) => boolean;
  onTopic: (selection: { subject: Subject; topic: Subject['topics'][number] }) => void;
  onNavigate: (screen: Screen) => void;
}) {
  const [activeSubject, setActiveSubject] = useState<Subject | null>(null);
  const doneCount = progress?.completed.length || 0;
  const recommendation = progress?.recommendation;
  const recommendedSubject = recommendation ? subjects.find((subject) => subject.id === recommendation.subject) : undefined;
  const recommendedTopic = recommendedSubject?.topics.find((topic) => topic.id === recommendation?.topic);

  return <div className="page universe-page">
    <div className="page-heading heading-universe">
      <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR KNOWLEDGE GALAXY</div><h1>Where will curiosity<br /><span>take you, {user.name.split(' ')[0]}?</span></h1><p>Every subject is a world. Every question, a new way in.</p></div>
      <div className="universe-quickstats"><div><strong>{doneCount.toString().padStart(2, '0')}</strong><span>TOPICS FOUND</span></div><i /><div><strong>{Math.floor((progress?.totalMinutes || 0) / 60)}<small>h</small> {(progress?.totalMinutes || 0) % 60}<small>m</small></strong><span>TIME IN YOUR UNIVERSE</span></div></div>
    </div>
    <div className="universe-layout">
      <section className={`galaxy-panel ${activeSubject ? 'planet-open' : ''}`}>
        <div className="galaxy-topline"><span><span className="live-orbit" /> FIVE WORLDS, INFINITE QUESTIONS</span><button onClick={() => setActiveSubject(null)} className={activeSubject ? 'back-planets' : 'hidden'}><ArrowLeft size={14} /> All worlds</button></div>
        {!activeSubject ? <div className="planet-stage">
          <div className="galaxy-backdrop-orbit orbit-a" /><div className="galaxy-backdrop-orbit orbit-b" />
          <div className="central-star"><span>✦</span><small>YOUR<br />UNIVERSE</small></div>
          {subjects.map((subject, index) => {
            const count = subject.topics.filter((topic) => isComplete(subject.id, topic.id)).length;
            return <button key={subject.id} className={`planet planet-${index + 1}`} style={{ '--planet-color': subject.color, '--planet-index': index } as React.CSSProperties} onClick={() => setActiveSubject(subject)} aria-label={`Explore ${subject.name}, ${count} topics completed`}>
              <span className="planet-glow" /><span className="planet-core">{subject.icon}</span><span className="planet-info"><b>{subject.name}</b><small>{count}/{subject.topics.length} discovered</small></span>
            </button>;
          })}
          <span className="galaxy-spark spark-a">✦</span><span className="galaxy-spark spark-b">·</span><span className="galaxy-spark spark-c">✧</span>
          <span className="planet-hint"><Compass size={13} /> Select a world to begin exploring</span>
        </div> : <div className="topic-explorer">
          <div className="topic-world-heading"><div className="topic-world-orb" style={{ '--planet-color': activeSubject.color } as React.CSSProperties}>{activeSubject.icon}</div><div><span className="eyebrow">A WORLD OF ITS OWN</span><h2>{activeSubject.name}</h2><p>{activeSubject.subtitle}</p></div></div>
          <div className="topic-track">{activeSubject.topics.map((topic, index) => <button className="topic-node" key={topic.id} onClick={() => onTopic({ subject: activeSubject, topic })}>
            <span className={`topic-node-icon ${isComplete(activeSubject.id, topic.id) ? 'topic-done' : ''}`}>{isComplete(activeSubject.id, topic.id) ? <Check size={15} /> : <span>{String(index + 1).padStart(2, '0')}</span>}</span>
            <span className="topic-node-copy"><small>{topic.level.toUpperCase()}</small><b>{topic.name}</b><span>{topic.description}</span></span><ChevronRight size={16} />
          </button>)}</div>
        </div>}
      </section>
      <aside className="universe-aside">
        <section className="recommendation-panel">
          <div className="panel-kicker"><span className="kicker-icon"><Sparkles size={14} /></span> A THOUGHT FOR YOU</div>
          {recommendation && recommendedTopic && recommendedSubject ? <>
            <div className="rec-orb" style={{ '--planet-color': recommendedSubject.color } as React.CSSProperties}><span>{recommendedSubject.icon}</span><i /></div>
            <span className="rec-eyebrow">{recommendation.type === 'revision' ? 'A MOMENT TO REVISIT' : 'YOUR NEXT DISCOVERY'}</span>
            <h3>{recommendedTopic.name}</h3>
            <p>{recommendation.reason}</p>
            <button className="text-link" onClick={() => onTopic({ subject: recommendedSubject, topic: recommendedTopic })}>Step inside <ArrowRight size={14} /></button>
          </> : <><div className="rec-orb"><span>✦</span></div><span className="rec-eyebrow">YOUR FIRST DISCOVERY</span><h3>Choose a world</h3><p>Your learning path will become more personal with every step.</p><button className="text-link" onClick={() => document.querySelector('.planet-stage')?.scrollIntoView({ behavior: 'smooth' })}>Explore the galaxy <ArrowRight size={14} /></button></>}
        </section>
        {discovery && <section className="discovery-panel"><div className="discovery-top"><span><Star size={14} /> DAILY DISCOVERY</span><span className="discovery-dot" /></div><div className="discovery-tag">{discovery.subject}</div><h3>{discovery.title}</h3><p>{discovery.text}</p><div className="discovery-foot"><span>One small wonder, every day.</span><span className="discovery-glyph">✧</span></div></section>}
        <button className="soul-nudge" onClick={() => onNavigate('soul')}><span className="nudge-orb"><span className="soul-orb" /></span><span><small>CURIOUS ABOUT SOMETHING?</small><b>Ask SOUL anything</b></span><ArrowRight size={15} /></button>
      </aside>
    </div>
  </div>;
}

function TopicDialog({ subject, topic, complete, mode, onClose, onComplete, onAsk, onChallenge, onStudyMinute }: {
  subject: Subject; topic: Subject['topics'][number]; complete: boolean; mode: LearningMode;
  onClose: () => void; onComplete: () => void; onAsk: () => void; onChallenge: () => void; onStudyMinute: (subject: string, topic: string) => Promise<void>;
}) {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [studyError, setStudyError] = useState('');
  const lastLoggedMinute = useRef(0);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  useEffect(() => {
    const minute = Math.floor(seconds / 60);
    if (minute > 0 && minute > lastLoggedMinute.current) {
      lastLoggedMinute.current = minute;
      onStudyMinute(subject.id, topic.id).catch((error: unknown) => setStudyError(error instanceof Error ? error.message : 'Could not save your study time.'));
    }
    if (seconds >= 15 * 60) setRunning(false);
  }, [seconds, onStudyMinute, subject.id, topic.id]);

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="topic-modal">
      <button className="icon-button modal-close" onClick={onClose} aria-label="Close topic"><X size={18} /></button>
      <div className="topic-modal-head"><div className="topic-world-orb" style={{ '--planet-color': subject.color } as React.CSSProperties}>{subject.icon}</div><div><span className="eyebrow">{subject.name.toUpperCase()} · {topic.level.toUpperCase()}</span><h2>{topic.name}</h2></div></div>
      <p className="topic-intro">{topic.description} SOUL can shape a lesson around your questions, and a short challenge can help you check what stuck.</p>
      <div className="topic-ai-callout"><span className="callout-star">✦</span><div><b>Learn it your way</b><span>Choose an explanation style with SOUL, or take an AI-generated challenge.</span></div></div>
      <div className="topic-actions"><button className="button button-primary" onClick={onAsk}><Sparkles size={16} /> Learn with SOUL</button><button className="button button-secondary" onClick={onChallenge}><Target size={16} /> Start a challenge</button></div>
      <div className="study-timer"><div><Clock3 size={15} /><span>{Math.floor(seconds / 60).toString().padStart(2, '0')}:{(seconds % 60).toString().padStart(2, '0')} <small>of 15:00</small></span></div><button disabled={seconds >= 15 * 60} onClick={() => { setRunning(!running); setStudyError(''); }}><span>{seconds >= 15 * 60 ? <Check size={13} /> : running ? <Pause size={13} /> : <Play size={13} />}</span>{seconds >= 15 * 60 ? 'Focus complete' : running ? 'Pause focus' : seconds ? 'Resume focus' : 'Start a 15-minute focus'}</button>{studyError && <p role="alert">{studyError}</p>}</div>
      <button className={`complete-button ${complete ? 'is-complete' : ''}`} onClick={onComplete} disabled={complete}>{complete ? <><Check size={15} /> In your constellation</> : <><Star size={15} /> Mark this topic discovered</>}</button>
      <small className="topic-mode-note"><Zap size={12} /> Your current learning mode is {modes.find((item) => item.id === mode)?.label}</small>
    </section>
  </div>;
}

function Soul({ user, subjects, mode, initialContext }: { user: User; subjects: Subject[]; mode: LearningMode; initialContext: { subject: string; topic: string } | null }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(initialContext?.subject || '');
  const [selectedTopic, setSelectedTopic] = useState(initialContext?.topic || '');
  const [style, setStyle] = useState('clear');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [speechAvailable, setSpeechAvailable] = useState(false);

  useEffect(() => {
    api<{ messages: Message[] }>('/api/history').then((result) => setMessages(result.messages)).catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load conversation history.'));
    setSpeechAvailable(Boolean((window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }).SpeechRecognition || (window as Window & { webkitSpeechRecognition?: RecognitionConstructor }).webkitSpeechRecognition));
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, busy]);

  async function sendMessage(message = input) {
    const trimmed = message.trim();
    if (!trimmed || busy) return;
    setMessages((current) => [...current, { role: 'user', content: trimmed }]);
    setInput(''); setBusy(true); setError('');
    try {
      const { answer, createdAt } = await post<{ answer: string; createdAt: string }>('/api/ai/chat', {
        message: trimmed, subject: selectedSubject || undefined, topic: selectedTopic || undefined, grade: user.grade || undefined, mode, style
      });
      setMessages((current) => [...current, { role: 'assistant', content: answer, createdAt }]);
    } catch (reason) {
      setMessages((current) => current.slice(0, -1));
      setInput(trimmed);
      setError(reason instanceof Error ? reason.message : 'SOUL could not answer right now.');
    } finally { setBusy(false); inputRef.current?.focus(); }
  }

  function startVoice() {
    const Speech = (window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }).SpeechRecognition
      || (window as Window & { webkitSpeechRecognition?: RecognitionConstructor }).webkitSpeechRecognition;
    if (!Speech) return;
    const recognition = new Speech();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) setInput((value) => `${value}${value ? ' ' : ''}${transcript}`);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start(); setListening(true);
  }

  function speak(text: string) {
    if (!('speechSynthesis' in window)) { setError('Text-to-speech is not supported in this browser.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setError('Audio playback was interrupted.'); };
    window.speechSynthesis.speak(utterance); setSpeaking(true);
  }

  const suggestions = selectedSubject
    ? [`Explain ${selectedSubject} in simple words`, 'Can you give me an example?', 'Ask me a question to check what I understand']
    : ['Why do we have seasons?', 'How do fractions work?', 'Can you explain something with an analogy?'];

  return <div className="page soul-page">
    <div className="soul-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR ONE-TO-ONE LEARNING COMPANION</div><h1>A mind beside yours.</h1><p>Bring a question. Leave with a new way of seeing.</p></div><div className="soul-heading-orb"><span className="soul-orb" /><div><b>SOUL</b><span>Here with you</span></div><i /></div></div>
    <div className="soul-workspace">
      <aside className="soul-context">
        <div className="context-orb-wrap"><div className="soul-orb context-orb"><span /></div><span className="context-orbit orbit-x" /><span className="context-orbit orbit-y" /></div>
        <div className="context-title"><span>YOUR COMPANION</span><h3>SOUL</h3><p>Curious, patient, always on your side.</p></div>
        <div className="context-divider" />
        <label className="select-label">LEARNING ABOUT<select value={selectedSubject} onChange={(event) => { setSelectedSubject(event.target.value); setSelectedTopic(''); }}><option value="">Anything at all</option>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subject.name}</option>)}</select></label>
        {selectedSubject && <label className="select-label">TOPIC<select value={selectedTopic} onChange={(event) => setSelectedTopic(event.target.value)}><option value="">Whole subject</option>{subjects.find((subject) => subject.id === selectedSubject)?.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select></label>}
        <label className="select-label">EXPLAIN IT<select value={style} onChange={(event) => setStyle(event.target.value)}><option value="clear">Clearly</option><option value="simple">In simple English</option><option value="examples">With examples</option><option value="steps">Step by step</option><option value="analogy">With an analogy</option><option value="short">Short and sweet</option></select></label>
        <div className="mode-reminder"><Zap size={13} /><span>LEARNING MODE</span><b>{modes.find((item) => item.id === mode)?.label}</b></div>
        <div className="history-reminder"><History size={14} /><span>Your conversation is saved privately.</span></div>
      </aside>
      <section className="conversation-panel">
        <div className="conversation-top"><div><span className="live-orbit" /><b>SOUL is listening</b></div><button className="conversation-history" onClick={() => setMessages([])} disabled={messages.length === 0}><History size={14} /> Clear this view</button></div>
        <div className="conversation-stream" aria-live="polite">
          {messages.length === 0 ? <div className="conversation-empty"><div className="empty-orb"><div className="soul-orb" /></div><div className="greeting-hello">Hello, {user.name.split(' ')[0]} <span>✦</span></div><h2>What are you wondering about?</h2><p>There are no silly questions here. Let’s find your way into it together.</p><div className="suggestion-list">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => sendMessage(suggestion)}>{suggestion}<ArrowRight size={13} /></button>)}</div></div> : <div className="message-list">{messages.map((message, index) => <div key={`${message.createdAt || index}-${index}`} className={`message-row ${message.role === 'user' ? 'from-user' : 'from-soul'}`}>
            {message.role === 'assistant' && <div className="message-avatar"><span className="soul-orb" /></div>}
            <div className="message-content"><small>{message.role === 'assistant' ? 'SOUL' : 'YOU'}</small><div className="message-bubble">{message.content}</div>
              {message.role === 'assistant' && <button className="listen-answer" onClick={() => speaking ? window.speechSynthesis.cancel() : speak(message.content)}><Volume2 size={13} /> {speaking ? 'Stop audio' : 'Listen'}</button>}</div>
            {message.role === 'user' && <div className="user-message-avatar">{user.name.charAt(0).toUpperCase()}</div>}
          </div>)}{busy && <div className="message-row from-soul"><div className="message-avatar"><span className="soul-orb" /></div><div className="message-content"><small>SOUL IS THINKING</small><div className="typing-indicator"><i /><i /><i /></div></div></div>}<div ref={endRef} /></div>}
        </div>
        {error && <div className="ai-error" role="alert"><CircleHelp size={15} />{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={13} /></button></div>}
        <form className="composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}>
          <textarea ref={inputRef} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask anything. Start anywhere…" rows={1} maxLength={4000} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} disabled={busy} />
          <div className="composer-actions">{speechAvailable && <button type="button" className={`composer-tool ${listening ? 'recording' : ''}`} aria-label={listening ? 'Listening' : 'Speak your question'} onClick={startVoice}><Mic size={16} /></button>}<span className="composer-hint">SHIFT + ENTER FOR A NEW LINE</span><button className="send-button" type="submit" disabled={!input.trim() || busy} aria-label="Send question"><Send size={16} /></button></div>
        </form>
        <div className="conversation-privacy"><span>✦</span> Thoughtful answers, not a replacement for your teacher.</div>
      </section>
    </div>
  </div>;
}

function Arena({ subjects, onProgress, initialContext }: { subjects: Subject[]; onProgress: () => Promise<void>; initialContext: { subject: string; topic: string } | null }) {
  const [subjectId, setSubjectId] = useState(initialContext?.subject || subjects[0]?.id || '');
  const [topicId, setTopicId] = useState(initialContext?.topic || '');
  const [difficulty, setDifficulty] = useState('steady');
  const [count, setCount] = useState(5);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [history, setHistory] = useState<{ id: string; subject: string; topic: string; difficulty: string; score: number; total: number; createdAt: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [clockRunning, setClockRunning] = useState(false);
  const activeSubject = subjects.find((subject) => subject.id === subjectId);

  useEffect(() => {
    if (activeSubject && !activeSubject.topics.some((topic) => topic.id === topicId)) setTopicId(activeSubject.topics[0]?.id || '');
  }, [activeSubject, topicId]);
  useEffect(() => {
    api<{ attempts: typeof history }>('/api/quizzes/history').then(({ attempts }) => setHistory(attempts)).catch(() => {});
  }, []);
  useEffect(() => {
    const previous = history.find((attempt) => attempt.subject === subjectId && attempt.topic === topicId);
    if (!previous) return;
    const recentScore = previous.score / previous.total;
    setDifficulty(recentScore >= 0.8 ? 'stretch' : recentScore < 0.5 ? 'gentle' : 'steady');
  }, [history, subjectId, topicId]);
  useEffect(() => {
    if (!clockRunning || result) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [clockRunning, result]);

  async function generateQuiz(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setQuiz(null); setResult(null); setAnswers([]); setSeconds(0); setClockRunning(false);
    try {
      const generated = await post<{ quiz: Quiz }>('/api/ai/quiz', { subject: subjectId, topic: topicId, difficulty, count });
      setQuiz(generated.quiz); setClockRunning(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create a challenge.'); }
    finally { setBusy(false); }
  }

  async function submitQuiz() {
    if (!quiz || answers.some((answer) => answer < 0)) { setError('Choose an answer for every question before finishing.'); return; }
    setBusy(true); setError('');
    try {
      const submitted = await post<{ result: QuizResult }>(`/api/quizzes/${quiz.id}/submit`, { answers });
      setResult(submitted.result); setClockRunning(false);
      const fresh = await api<{ attempts: typeof history }>('/api/quizzes/history');
      setHistory(fresh.attempts);
      await onProgress();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your score.'); }
    finally { setBusy(false); }
  }

  const formattedTime = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  return <div className="page arena-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> THE MIND ARENA</div><h1>Ready to surprise<br /><span>yourself?</span></h1><p>Every challenge is a new chance to notice what you know.</p></div><div className="arena-emblem"><div className="arena-emblem-ring"><Target size={29} /></div><span>YOUR NEXT<br />BREAKTHROUGH</span></div></div>
    <div className="arena-layout">
      <section className="arena-main">
        {!quiz ? <form className="challenge-setup" onSubmit={generateQuiz}>
          <div className="setup-label"><span className="setup-number">01</span><div><b>Choose a world</b><span>What would you like to explore?</span></div></div>
          <div className="setup-selects"><label>SUBJECT<select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>TOPIC<select value={topicId} onChange={(event) => setTopicId(event.target.value)}>{activeSubject?.topics.map((topic) => <option value={topic.id} key={topic.id}>{topic.name}</option>)}</select></label></div>
          <div className="setup-label difficulty-title"><span className="setup-number">02</span><div><b>Set your stretch</b><span>Suggested by your most recent result for this topic.</span></div></div>
          <div className="difficulty-options">{[['gentle', 'Gentle', 'Find your footing'], ['steady', 'Steady', 'Build your confidence'], ['stretch', 'Stretch', 'Go a little further']].map(([value, title, caption]) => <button type="button" key={value} className={`difficulty-option ${difficulty === value ? 'chosen' : ''}`} onClick={() => setDifficulty(value)}><span className="difficulty-signal"><i /><i /><i /></span><b>{title}</b><small>{caption}</small></button>)}</div>
          <div className="challenge-bottom"><label>QUESTIONS<select value={count} onChange={(event) => setCount(Number(event.target.value))}><option value={3}>3 · Quick spark</option><option value={5}>5 · A little deeper</option><option value={8}>8 · Full exploration</option><option value={10}>10 · Deep dive</option></select></label><button className="button button-primary" disabled={busy || !topicId}>{busy ? <span className="spinner" /> : <Sparkles size={16} />}{busy ? 'Creating your challenge…' : 'Create a challenge'}<ArrowRight size={15} /></button></div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="ai-powered-note"><Sparkles size={14} /> Original questions generated for you by SOUL. No question banks, no shortcuts.</div>
        </form> : <section className="quiz-run">
          <div className="quiz-run-head"><div><span className="eyebrow">{quiz.subject} · {quiz.difficulty.toUpperCase()} MODE</span><h2>{quiz.topic.replace(/-/g, ' ')}</h2></div><div className="timer-pill"><Clock3 size={15} /> {formattedTime}</div></div>
          {result ? <div className="quiz-results"><div className="result-sigil"><Trophy size={26} /></div><span className="eyebrow">CHALLENGE COMPLETE</span><h2>{result.percent >= 80 ? 'Look what you know.' : result.percent >= 50 ? 'You’re finding your way.' : 'Every try teaches you.'}</h2><div className="result-score">{result.score}<span> / {result.total}</span></div><p>Right answers. What matters most is what you noticed.</p><div className="explanation-list">{result.answers.map((answer, index) => <div key={index} className={`explanation-row ${answer.correct ? 'answer-right' : 'answer-review'}`}><span>{answer.correct ? <Check size={15} /> : <CircleHelp size={15} />}</span><div><b>Question {index + 1} · {answer.correct ? 'You got it' : 'A chance to learn'}</b><p>{answer.explanation}</p></div></div>)}</div><div className="result-actions"><button className="button button-secondary" onClick={() => { setQuiz(null); setResult(null); }}>Try another challenge</button></div></div> : <>
            <div className="quiz-progress-track"><span style={{ width: `${answers.filter((answer) => answer >= 0).length / quiz.questions.length * 100}%` }} /></div>
            {quiz.questions.map((question, index) => <div className="quiz-question" key={index}><div className="question-count">QUESTION {String(index + 1).padStart(2, '0')} <span>OF {String(quiz.questions.length).padStart(2, '0')}</span></div><h3>{question.question}</h3><div className="answer-options">{question.options.map((option, optionIndex) => <button type="button" key={optionIndex} className={answers[index] === optionIndex ? 'answer-selected' : ''} onClick={() => setAnswers((current) => { const updated = [...current]; updated[index] = optionIndex; return updated; })}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}</button>)}</div></div>)}
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="quiz-submit-row"><span>{answers.filter((answer) => answer >= 0).length} of {quiz.questions.length} answered</span><button className="button button-primary" onClick={submitQuiz} disabled={busy}>{busy ? 'Saving…' : 'Finish challenge'}<ArrowRight size={15} /></button></div>
          </>}
        </section>}
      </section>
      <aside className="arena-aside"><div className="arena-aside-card"><div className="arena-side-glow" /><span className="side-eyebrow">A NOTE FROM SOUL</span><div className="side-quote">“Curiosity is a better compass than certainty.”</div><div className="side-signature"><span className="mini-soul-orb"><span className="soul-orb" /></span><span>Keep going,<br /><b>you’re doing beautifully.</b></span></div></div>
        <div className="attempt-card"><div className="attempt-title"><span><History size={15} /> YOUR RECENT MISSIONS</span><span>{history.length}</span></div>{history.length ? history.slice(0, 4).map((attempt) => <div key={attempt.id} className="attempt-row"><div><b>{attempt.topic.replace(/-/g, ' ')}</b><small>{attempt.subject}</small></div><strong>{attempt.score}<span>/{attempt.total}</span></strong></div>) : <div className="attempt-empty">Your first challenge is waiting. The story starts when you do.</div>}</div></aside>
    </div>
  </div>;
}

function Memory({ subjects }: { subjects: Subject[] }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<Note | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('note');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const filtered = useMemo(() => notes.filter((note) => `${note.title} ${note.subject} ${note.content}`.toLowerCase().includes(query.toLowerCase())), [notes, query]);

  useEffect(() => { api<{ notes: Note[] }>('/api/notes').then(({ notes: saved }) => setNotes(saved)).catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not open Memory Lab.')).finally(() => setBusy(false)); }, []);

  function createNew() {
    setShowMapPreview(false);
    setSelected({ id: '', title: '', subject: '', content: '', kind, updatedAt: '' });
    setError('');
  }

  async function saveNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const body = { title: String(form.get('title') || ''), subject: String(form.get('subject') || ''), content: String(form.get('content') || ''), kind };
    setSaving(true); setError('');
    try {
      const result = selected.id
        ? await api<{ note: Note }>(`/api/notes/${selected.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : await post<{ note: Note }>('/api/notes', body);
      setNotes((current) => selected.id ? current.map((item) => item.id === result.note.id ? result.note : item) : [result.note, ...current]);
      setSelected(result.note);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this memory.'); }
    finally { setSaving(false); }
  }

  async function deleteNote(id: string) {
    try {
      await api(`/api/notes/${id}`, { method: 'DELETE' });
      setNotes((current) => current.filter((note) => note.id !== id));
      setSelected(null); setConfirmDelete(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete this memory.'); }
  }

  async function draftWithSoul() {
    if (!selected) return;
    const title = document.querySelector<HTMLInputElement>('.editor-title')?.value.trim();
    if (!title) {
      setError('Give your memory a title or topic before asking SOUL to draft it.');
      return;
    }
    const subject = document.querySelector<HTMLSelectElement>('[name="subject"]')?.value || '';
    const instructions: Record<string, string> = {
      note: 'Create a clear set of smart study notes with key ideas and a helpful example.',
      flashcard: 'Create one useful flashcard. Format it as "FRONT: ..." then "BACK: ...", with a concise answer.',
      summary: 'Write a concise, accurate summary in plain language, followed by three key takeaways.',
      revision: 'Create a revision sheet with key terms, essential facts, and three self-check questions.',
      mindmap: 'Create a visual mind map as a text outline. Start with the central idea, then use indented branches with clear connections and short sub-branches.'
    };
    setDrafting(true); setError('');
    try {
      const { answer } = await post<{ answer: string }>('/api/ai/chat', {
        message: `For my Memory Lab, ${instructions[kind]} Topic: "${title}".`,
        subject: subject || undefined,
        mode: 'revision',
        style: 'clear'
      });
      setSelected((current) => current ? { ...current, title, subject, content: answer, kind } : current);
      setShowMapPreview(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'SOUL could not draft this memory.');
    } finally { setDrafting(false); }
  }

  const countByKind = (item: string) => notes.filter((note) => note.kind === item).length;

  return <div className="page memory-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> THE MEMORY LAB</div><h1>Ideas worth<br /><span>keeping close.</span></h1><p>A living workspace for everything you’re learning and becoming.</p></div><button className="button button-primary create-note" onClick={createNew}><Plus size={16} /> New memory</button></div>
    <div className="memory-types">{[['note', '01', 'Smart notes'], ['flashcard', '02', 'Flashcards'], ['mindmap', '03', 'Mind maps'], ['summary', '04', 'Short summaries'], ['revision', '05', 'Revision sheets']].map(([id, number, label]) => <button key={id} className={`memory-type ${kind === id ? 'type-active' : ''}`} onClick={() => setKind(id)}><span>{number}</span><b>{label}</b><small>{countByKind(id)} saved</small><i /></button>)}</div>
    <div className={`memory-workspace ${selected ? 'editor-open' : ''}`}>
      <section className="memory-library"><div className="library-heading"><div><span>YOUR COLLECTION</span><h2>Memories <small>{notes.length.toString().padStart(2, '0')}</small></h2></div><button className="icon-button" onClick={createNew} aria-label="Create a memory"><Plus size={17} /></button></div>
        <div className="memory-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a thought…" /></div>
        <div className="memory-list">{busy ? <><div className="memory-skeleton" /><div className="memory-skeleton" /><div className="memory-skeleton" /></> : filtered.length ? filtered.map((note) => <button key={note.id} className={`memory-list-item ${selected?.id === note.id ? 'memory-selected' : ''}`} onClick={() => { setSelected(note); setKind(note.kind); }}>
          <span className={`memory-kind-symbol ${note.kind}`}>{note.kind === 'flashcard' ? '◈' : note.kind === 'summary' ? '≋' : note.kind === 'revision' ? '✣' : note.kind === 'mindmap' ? '⌘' : '✎'}</span><span className="memory-list-copy"><b>{note.title}</b><small>{note.subject || 'Unsorted'} · {new Date(note.updatedAt).toLocaleDateString()}</small><span>{note.content.slice(0, 66) || 'An empty page, ready for an idea.'}</span></span><ChevronRight size={15} />
        </button>) : <div className="memory-empty"><div>✧</div><b>{query ? 'Nothing in this orbit' : 'Your first thought goes here'}</b><span>{query ? 'Try another search.' : 'Save something worth remembering.'}</span>{!query && <button onClick={createNew}>Make a memory <ArrowRight size={13} /></button>}</div>}</div>
      </section>
      <section className="memory-canvas">{selected ? <form className="memory-editor" onSubmit={saveNote}>
        <div className="editor-top"><span className="eyebrow">{selected.id ? 'BACK IN YOUR COLLECTION' : 'A BRAND NEW MEMORY'}</span><div className="editor-actions"><button type="button" className="draft-button" onClick={() => void draftWithSoul()} disabled={drafting}>{drafting ? <span className="spinner" /> : <Sparkles size={13} />}{drafting ? 'SOUL is thinking' : 'Draft with SOUL'}</button>{selected.id && <button type="button" className="icon-button danger-icon" aria-label="Delete memory" onClick={() => setConfirmDelete(selected.id)}><Trash2 size={16} /></button>}<button type="button" className="icon-button" onClick={() => setSelected(null)} aria-label="Close editor"><X size={17} /></button></div></div>
        <input name="title" className="editor-title" placeholder="Give this thought a name…" defaultValue={selected.title} required maxLength={120} key={`${selected.id}-title`} />
        <div className="editor-meta"><label>SUBJECT<select name="subject" defaultValue={selected.subject} key={`${selected.id}-subject`}><option value="">Unsorted</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>MEMORY TYPE<select value={kind} onChange={(event) => { setKind(event.target.value); setShowMapPreview(false); }}><option value="note">Smart note</option><option value="flashcard">Flashcard</option><option value="mindmap">Mind map</option><option value="summary">Short summary</option><option value="revision">Revision sheet</option></select></label></div>
        <div className="editor-canvas">{kind === 'flashcard' && <div className="flashcard-hint"><span>◈</span> FRONT · WRITE A QUESTION OR IDEA ABOVE <i /> BACK · ADD YOUR ANSWER BELOW</div>}
          {kind === 'mindmap' && <div className="mindmap-tools"><span>⌘ &nbsp; Branch ideas from a central concept</span><button type="button" onClick={() => setShowMapPreview(!showMapPreview)} disabled={!selected.content.trim()}>{showMapPreview ? 'Edit outline' : 'Preview mind map'}</button></div>}
          {kind === 'mindmap' && showMapPreview ? <MindMapPreview title={selected.title} content={selected.content} /> : <textarea name="content" placeholder={kind === 'flashcard' ? 'Write the answer on the back of your card…' : kind === 'summary' ? 'Capture the idea in a few clear sentences…' : kind === 'revision' ? 'Gather the key points you want to revisit…' : kind === 'mindmap' ? 'Add one branch per line, or ask SOUL to create a visual outline…' : 'Write, sketch in words, or collect a thought…'} value={selected.content} onChange={(event) => setSelected((current) => current ? { ...current, content: event.target.value } : current)} key={`${selected.id}-content`} maxLength={20000} />}
        </div>
        <div className="editor-bottom"><span><span className="save-dot" /> Private to your account</span><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save memory'}<Check size={15} /></button></div>
        {error && <div className="form-error">{error}</div>}
      </form> : <div className="memory-empty-canvas"><div className="memory-canvas-graphic"><span className="canvas-ring ring-one" /><span className="canvas-ring ring-two" /><span className="canvas-core">✧</span><i>01</i><i>02</i><i>03</i></div><span className="eyebrow">A THOUGHT CAN TAKE ROOT</span><h2>Your ideas, held<br />in one place.</h2><p>Select a memory to shape it, or let a new idea find its way onto the page.</p><button className="button button-secondary" onClick={createNew}><SquarePen size={15} /> Create a memory</button></div>}
      </section>
    </div>
    {confirmDelete && <div className="confirm-inline" role="alertdialog"><div><b>Let this memory go?</b><span>This can’t be undone.</span></div><button onClick={() => setConfirmDelete(null)}>Keep it</button><button className="delete-confirm" onClick={() => void deleteNote(confirmDelete)}>Delete</button></div>}
  </div>;
}

function MindMapPreview({ title, content }: { title: string; content: string }) {
  const branches = content.split(/\r?\n/).map((line) => line.replace(/^[\s│├└─>*-]+/, '').trim()).filter(Boolean).slice(0, 12);
  return <div className="mindmap-preview"><svg viewBox="0 0 640 280" preserveAspectRatio="none" aria-hidden="true">{branches.map((_, index) => {
    const y = 35 + (index + 1) * (210 / Math.max(branches.length, 1));
    const x2 = index % 2 ? 80 : 560;
    return <path key={index} d={`M 320 140 C ${index % 2 ? 260 : 380} 140, ${index % 2 ? 200 : 440} ${y}, ${x2} ${y}`} />;
  })}</svg><div className="mindmap-center">{title || 'Your idea'}</div>{branches.map((branch, index) => <div key={`${index}-${branch}`} className={`mindmap-branch branch-${index % 2}`} style={{ '--branch-y': `${8 + (index + 1) * (72 / Math.max(branches.length, 1))}%`, '--branch-index': index } as React.CSSProperties}>{branch}</div>)}</div>;
}

function Growth({ progress, subjects, isComplete, onTopic }: { progress: Progress | null; subjects: Subject[]; isComplete: (subject: string, topic: string) => boolean; onTopic: (subject: Subject, topic: Subject['topics'][number]) => void }) {
  const done = progress?.completed.length || 0;
  const quizCount = progress?.attempts.reduce((sum, item) => sum + item.tries, 0) || 0;
  const average = progress?.attempts.length
    ? Math.round(progress.attempts.reduce((sum, item) => sum + item.average * item.tries, 0) / quizCount * 100)
    : null;
  const weeklyDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setDate(date.getDate() - 6 + index);
    return date.toISOString().slice(0, 10);
  });
  const daySet = new Set(progress?.recentDays || []);
  const activeDaysThisWeek = weeklyDates.filter((date) => daySet.has(date)).length;
  const subjectStats = new Map((progress?.subjectStats || []).map((item) => [item.subject, item]));
  const weak = [...(progress?.attempts || [])].sort((a, b) => a.average - b.average)[0];
  const strong = [...(progress?.attempts || [])].sort((a, b) => b.average - a.average)[0];

  return <div className="page growth-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR GROWTH CONSTELLATION</div><h1>You are becoming<br /><span>more than you know.</span></h1><p>Not a score. A map of the effort, questions, and ideas that are yours.</p></div><div className="constellation-mark"><span className="constellation-star cs-a">✦</span><span className="constellation-star cs-b">✧</span><span className="constellation-star cs-c">✦</span><span className="constellation-star cs-d">·</span><i /></div></div>
    <div className="growth-metrics"><div className="growth-metric"><span className="metric-symbol">✦</span><div><strong>{done}</strong><span>TOPICS DISCOVERED</span></div><small>Across every world</small></div><div className="growth-metric"><span className="metric-symbol">◷</span><div><strong>{Math.floor((progress?.totalMinutes || 0) / 60)}<i>h</i> {(progress?.totalMinutes || 0) % 60}<i>m</i></strong><span>TIME WELL SPENT</span></div><small>Your curious minutes</small></div><div className="growth-metric"><span className="metric-symbol">♨</span><div><strong>{progress?.streak || 0}<i> days</i></strong><span>YOUR RHYTHM</span></div><small>Consecutive active days</small></div><div className="growth-metric"><span className="metric-symbol">◎</span><div><strong>{average === null ? '—' : `${average}%`}</strong><span>CHALLENGE AVERAGE</span></div><small>{quizCount ? `${quizCount} saved missions` : 'Your first is waiting'}</small></div></div>
    <div className="growth-grid"><section className="constellation-panel"><div className="growth-panel-heading"><div><span className="panel-kicker"><span className="kicker-icon"><Star size={13} /></span> WORLDS YOU’VE TOUCHED</span><h2>Your constellation</h2></div><span className="constellation-count">{done.toString().padStart(2, '0')} STARS</span></div>
      <div className="constellation-map"><svg className="constellation-lines" viewBox="0 0 720 300" preserveAspectRatio="none" aria-hidden="true">{subjects.map((subject, index) => {
        const x = 82 + index * 138; const count = subject.topics.filter((topic) => isComplete(subject.id, topic.id)).length;
        if (!count) return null;
        return <g key={subject.id}><path d={`M ${x} 160 Q ${x + 25} 98 ${x + 67} ${160 + Math.sin(index) * 28} T ${x + 110} 120`} /><path d={`M ${x + 110} 120 Q ${x + 123} 182 ${x + 74} 220`} /></g>;
      })}</svg>
        <div className="constellation-subjects">{subjects.map((subject, index) => {
          const stats = subjectStats.get(subject.id);
          const completedTopics = subject.topics.filter((topic) => isComplete(subject.id, topic.id));
          const rate = completedTopics.length / subject.topics.length;
          return <div className={`constellation-subject cs-subject-${index}`} key={subject.id}><div className={`constellation-planet ${rate ? 'has-stars' : ''}`} style={{ '--planet-color': subject.color, '--fill-rate': `${rate * 100}%` } as React.CSSProperties}><span>{subject.icon}</span><i /></div><b>{subject.name}</b><small>{completedTopics.length} / {subject.topics.length} found</small>{stats?.minutes ? <em>{stats.minutes} min in orbit</em> : null}
            {completedTopics.length > 0 && <div className="subject-stars">{completedTopics.map((topic, topicIndex) => <button title={`${topic.name} — discovered`} key={topic.id} style={{ '--star-index': topicIndex } as React.CSSProperties} onClick={() => onTopic(subject, topic)}>✦</button>)}</div>}
          </div>;
        })}</div>
        {!done && <div className="constellation-empty-note"><span>✦</span> Your first completed topic will light up the stars.</div>}
      </div>
      </section>
      <aside className="growth-aside"><section className="week-panel"><span className="panel-kicker"><span className="kicker-icon"><Activity size={13} /></span> YOUR WEEK IN MOTION</span><div className="week-days">{weeklyDates.map((date, index) => <div className="week-day" key={date}><span>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][new Date(`${date}T12:00:00`).getDay() === 0 ? 6 : new Date(`${date}T12:00:00`).getDay() - 1]}</span><i className={daySet.has(date) ? 'day-active' : ''}>{daySet.has(date) ? <Check size={12} /> : '·'}</i><small>{index === 6 ? 'TODAY' : ''}</small></div>)}</div><p>{progress?.todayMinutes || 0} / {progress?.dailyGoalMinutes || 15} min of today’s learning intention · {activeDaysThisWeek} active day{activeDaysThisWeek === 1 ? '' : 's'} this week.{progress?.weeklyImprovement !== null && progress?.weeklyImprovement !== undefined ? ` Challenge average ${progress.weeklyImprovement >= 0 ? 'up' : 'down'} ${Math.abs(progress.weeklyImprovement)} points over the previous week.` : ''}</p></section>
        <section className="insight-panel"><span className="panel-kicker"><span className="kicker-icon"><Sparkles size={13} /></span> WHAT YOUR JOURNEY SAYS</span>{weak || strong ? <><div className="insight-signal"><span className="signal-ring"><i /></span><span>{weak && weak.average < 0.7 ? 'A PLACE TO GROW' : 'A STRENGTH TO KEEP'}<b>{weak && weak.average < 0.7 ? weak.topic.replace(/-/g, ' ') : (strong?.topic || '').replace(/-/g, ' ')}</b></span></div><p>{weak && weak.average < 0.7 ? 'Revisiting this topic with SOUL could help it settle.' : 'You’re building real confidence through practice.'}</p></> : <><div className="insight-signal"><span className="signal-ring"><i /></span><span>YOUR JOURNEY IS JUST BEGINNING<b>Every first step counts.</b></span></div><p>Try a challenge or mark a topic discovered to begin finding your learning rhythm.</p></>}</section></aside>
    </div>
  </div>;
}
