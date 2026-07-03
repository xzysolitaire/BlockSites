const { detectPageType } = require('../pageTypeDetector');

function makeDoc(html = '') {
  document.body.innerHTML = html;
  return document;
}

const emptyDoc = () => makeDoc('');

// ─── Video detection ──────────────────────────────────────────────────────────

describe('detectPageType — video', () => {
  test.each([
    ['https://www.youtube.com/watch?v=abc123'],
    ['https://www.youtube.com/shorts/abc123'],
    ['https://www.youtube.com/embed/abc123'],
    ['https://youtu.be/abc123'],
    ['https://vimeo.com/123456789'],
    ['https://www.twitch.tv/ninja'],
    ['https://www.dailymotion.com/video/x9abc12'],
  ])('detects video platform: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('video');
  });

  test('does not match unrelated domain containing "youtube"', () => {
    expect(detectPageType('https://www.youtubedownloader.com', emptyDoc())).toBe('page');
  });

  test.each([
    ['video.movie'],
    ['video.episode'],
  ])('detects og:type %s', (type) => {
    const doc = makeDoc(`<meta property="og:type" content="${type}" />`);
    expect(detectPageType('https://example.com/media', doc)).toBe('video');
  });

  test('detects content <video> element, skipping decorative (autoplay+muted+loop no controls)', () => {
    expect(detectPageType('https://example.com/media', makeDoc('<video src="/clip.mp4"></video>'))).toBe('video');
    expect(detectPageType('https://example.com', makeDoc('<video autoplay muted loop></video>'))).toBe('page');
    expect(detectPageType('https://example.com', makeDoc('<video autoplay muted loop controls></video>'))).toBe('video');
  });
});

// ─── Audio detection ──────────────────────────────────────────────────────────

describe('detectPageType — audio', () => {
  test.each([
    ['https://open.spotify.com/track/abc123'],
    ['https://open.spotify.com/album/abc123'],
    ['https://open.spotify.com/episode/abc123'],
    ['https://soundcloud.com/artist/trackname'],
    ['https://music.apple.com/album/xyz/123'],
  ])('detects audio platform: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('audio');
  });

  test.each([
    ['music.song'],
    ['music.album'],
  ])('detects og:type %s', (type) => {
    const doc = makeDoc(`<meta property="og:type" content="${type}" />`);
    expect(detectPageType('https://example.com/music', doc)).toBe('audio');
  });

  test('detects page with <audio> element', () => {
    expect(detectPageType('https://example.com/episode', makeDoc('<audio src="/podcast.mp3"></audio>'))).toBe('audio');
  });
});

// ─── Paper detection ──────────────────────────────────────────────────────────

describe('detectPageType — paper', () => {
  test.each([
    ['https://arxiv.org/abs/2401.12345'],
    ['https://arxiv.org/pdf/2401.12345'],
    ['https://pubmed.ncbi.nlm.nih.gov/12345678/'],
    ['https://www.biorxiv.org/content/10.1101/2024.01.01.123456'],
    ['https://ssrn.com/abstract=4567890'],
    ['https://doi.org/10.1038/nature12345'],
  ])('detects paper platform: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('paper');
  });

  test.each([
    ['https://example.com/report.pdf'],
    ['https://example.com/doc.pdf?version=2'],
    ['https://example.com/doc.pdf#page=3'],
  ])('detects .pdf URL: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('paper');
  });

  test('detects PDF via embedded <embed type="application/pdf">', () => {
    expect(detectPageType('https://example.com/viewer', makeDoc('<embed type="application/pdf" src="/file" />'))).toBe('paper');
  });

  test('detects PDF via <iframe src ending in .pdf>', () => {
    expect(detectPageType('https://example.com/viewer', makeDoc('<iframe src="/file.pdf"></iframe>'))).toBe('paper');
  });

  test('does not detect paper on a plain page with no signals', () => {
    expect(detectPageType('https://example.com/about', emptyDoc())).not.toBe('paper');
  });
});

// ─── Course detection ─────────────────────────────────────────────────────────

describe('detectPageType — course', () => {
  test.each([
    ['https://www.coursera.org/learn/machine-learning'],
    ['https://www.coursera.org/specializations/deep-learning'],
    ['https://www.coursera.org/professional-certificates/google-data-analytics'],
    ['https://www.udemy.com/course/python-bootcamp/'],
    ['https://www.edx.org/course/introduction-to-computer-science'],
    ['https://www.edx.org/learn/python'],
    ['https://www.khanacademy.org/math/algebra/unit/linear-equations/lesson/intro'],
    ['https://www.skillshare.com/en/classes/python-for-beginners/123456789'],
    ['https://brilliant.org/courses/calculus/'],
    ['https://www.pluralsight.com/courses/react-fundamentals'],
    ['https://www.linkedin.com/learning/python-essential-training'],
    ['https://university.example.com/course/intro-to-cs'],
    ['https://training.example.com/courses/advanced-python'],
  ])('detects course: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('course');
  });

  test('does not match Coursera homepage (no learn/specializations path)', () => {
    expect(detectPageType('https://www.coursera.org', emptyDoc())).toBe('page');
  });

  test('does not false-positive on unrelated "course" in a blog path', () => {
    expect(detectPageType('https://example.com/blog/golf-course-review', emptyDoc())).toBe('page');
  });

  test('detects generic /course/ and /courses/ paths on unlisted platforms', () => {
    expect(detectPageType('https://university.example.com/course/intro-to-cs', emptyDoc())).toBe('course');
    expect(detectPageType('https://training.example.com/courses/advanced-python', emptyDoc())).toBe('course');
  });
});

// ─── Docs detection ───────────────────────────────────────────────────────────

describe('detectPageType — docs', () => {
  test.each([
    ['https://docs.python.org/3/library/os.html'],
    ['https://developer.mozilla.org/en-US/docs/Web'],
    ['https://developers.google.com/maps/documentation'],
    ['https://devdocs.io/react/'],
    ['https://api.example.com/reference'],
    ['https://requests.readthedocs.io/en/latest/'],
  ])('detects docs URL: %s', (url) => {
    expect(detectPageType(url, emptyDoc())).toBe('docs');
  });

  test('does not match docs-like path on non-docs subdomain', () => {
    expect(detectPageType('https://github.com/user/repo/tree/main/docs', emptyDoc())).not.toBe('docs');
  });
});

// ─── Article detection ────────────────────────────────────────────────────────

describe('detectPageType — article', () => {
  test('detects article when og:type is "article"', () => {
    const doc = makeDoc('<meta property="og:type" content="article" />');
    expect(detectPageType('https://example.com/post', doc)).toBe('article');
  });

  test.each([
    ['NewsArticle'],
    ['BlogPosting'],
  ])('detects schema.org/%s type', (type) => {
    const doc = makeDoc(`<article itemtype="https://schema.org/${type}"></article>`);
    expect(detectPageType('https://example.com/post', doc)).toBe('article');
  });

  test('<article> alone without <time datetime> does not trigger article', () => {
    expect(detectPageType('https://example.com', makeDoc('<article><p>Content</p></article>'))).not.toBe('article');
    // But <article> + <time datetime> does
    expect(detectPageType('https://example.com/post', makeDoc('<article><time datetime="2026-06-08"></time></article>'))).toBe('article');
  });
});

// ─── Page catch-all ───────────────────────────────────────────────────────────

describe('detectPageType — page (catch-all)', () => {
  test('returns page for a plain homepage with no signals', () => {
    expect(detectPageType('https://news.ycombinator.com', emptyDoc())).toBe('page');
  });

  test('returns page for a blog post with no structured signals', () => {
    const doc = makeDoc('<h1>Hello</h1><p>Some text.</p>');
    expect(detectPageType('https://myblog.com/post', doc)).toBe('page');
  });

  test('returns page when og:type is "website"', () => {
    const doc = makeDoc('<meta property="og:type" content="website" />');
    expect(detectPageType('https://example.com', doc)).toBe('page');
  });

  test('does not throw on empty document body', () => {
    expect(() => detectPageType('https://example.com', emptyDoc())).not.toThrow();
  });
});

// ─── Priority ordering ────────────────────────────────────────────────────────

describe('detectPageType — priority ordering', () => {
  test('YouTube URL beats og:type=article and embed PDF signals', () => {
    expect(detectPageType('https://www.youtube.com/watch?v=abc', makeDoc('<meta property="og:type" content="article" />'))).toBe('video');
    expect(detectPageType('https://www.youtube.com/watch?v=abc', makeDoc('<embed type="application/pdf" />'))).toBe('video');
  });

  test('.pdf URL beats content <video> in DOM', () => {
    expect(detectPageType('https://example.com/file.pdf', makeDoc('<video src="/clip.mp4"></video>'))).toBe('paper');
  });

  test('og:type=article beats content <video> in DOM', () => {
    const doc = makeDoc('<meta property="og:type" content="article" /><video src="/clip.mp4"></video>');
    expect(detectPageType('https://example.com/post', doc)).toBe('article');
  });

  test('docs subdomain and arXiv URL beat conflicting signals', () => {
    expect(detectPageType('https://docs.example.com/guide', makeDoc('<meta property="og:type" content="article" />'))).toBe('docs');
    expect(detectPageType('https://arxiv.org/abs/2401.12345', makeDoc('<video src="/clip.mp4"></video>'))).toBe('paper');
  });
});
