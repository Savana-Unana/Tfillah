buttonOptions = [];
let dropdownOptions = [];
let slideCombos = {};
let buttonBackgroundById = {};
let dropdownBackgroundById = {};

const getById = (id) => document.getElementById(id);

const slideImageElement = getById("slideImage");
const slideNumberElement = getById("slideNumber");
const slideCounterElement = getById("counter");
const slideTitleElement = getById("slideTitle");
const slideLogoElement = getById("slideLogo");
const slideshowElement = getById("slideshow");
const slideCanvasElement = getById("slideCanvas");
const slideBackgroundElements = [getById("slideBackgroundA"), getById("slideBackgroundB")];
const slideBackgroundVideoElement = getById("slideBackgroundVideo");

const siddurSlot1Element = getById("siddur1");
const siddurSlot4Element = getById("siddur4");
const siddurSlot2Element = getById("siddur2");
const siddurSlot3Element = getById("siddur3");
const allSiddurElements = [siddurSlot1Element, siddurSlot4Element, siddurSlot2Element, siddurSlot3Element];

const setButtons = document.querySelectorAll(".set-btn");
const previousButton = getById("prevBtn");
const nextButton = getById("nextBtn");
const fullscreenButton = getById("fullscreenBtn");
const audioButton = getById("audioBtn");

let currentSetId = "";
let currentDayId = "";
let currentSlideIndex = 0;
let currentSlideEntry = null;
let hasRenderedAtLeastOnce = false;
let slideTransitionTimeout = null;
let slideUpdateToken = 0;
let activeBackgroundIndex = 0;
const backgroundLoadCache = new Map();
const edgeColorCache = new Map();
let controlsHideTimeout = null;
let slideAudioElement = null;
let activeAudioSlideKey = "";

const savedStateStorageKey = "tfillahSlideshowState";
const parshaApiBaseUrl = "https://www.hebcal.com/hebcal";
const holidayApiBaseUrl = "https://www.hebcal.com/hebcal";
const holidayLocation = {
  geo: "geoname",
  geonameid: "4164138",
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York"
};
let holidayItemsPromise = null;

let siddurSettings = {
  siddur1: { ashkenazi: "", sephardic: "" },
  siddur2: "",
  siddur3: "",
  siddur4: ""
};

let brandingSettings = { title: "", logo: "" };
let parshaEntries = [];
let selectedParshaName = "";
let activeParshaLabel = "";
let activeHolidayFlags = {
  chanukah: false,
  roshChodesh: false,
  succos: false,
  fastDay: false,
  shabbat: false,
  purim: false,
  fools: false,
  holiday: false,
  hallel: false,
  belated: false,
  yomYerushalayim: false,
  yomHaatzmaut: false
};
const parshaNameAliases = {
  Vaera: "Va'era",
  Vayera: "Vayeira",
  "Chayei Sara": "Chayei Sarah",
  Toldot: "Toledot",
  Shmini: "Shemini",
  "Achrei Mot": "Acharei Mot",
  Bamidbar: "Bemidbar",
  Nasso: "Naso",
  "Sh'lach": "Shelach",
  Vaetchanan: "Va'etchanan"
};
const hanukkahTorahNameByHolidayTitle = {
  "chanukah: 1 candle": "Chanukah Day 1",
  "chanukah: 2 candles": "Chanukah Day 2",
  "chanukah: 3 candles": "Chanukah Day 3",
  "chanukah: 4 candles": "Chanukah Day 4",
  "chanukah: 5 candles": "Chanukah Day 5",
  "chanukah: 6 candles": "Chanukah Day 6",
  "chanukah: 7 candles": "Chanukah Day 7",
  "chanukah: 8 candles": "Chanukah Day 8",
  "chanukah: 8th day": "Chanukah Day 8",
  "hanukkah: 1 candle": "Chanukah Day 1",
  "hanukkah: 2 candles": "Chanukah Day 2",
  "hanukkah: 3 candles": "Chanukah Day 3",
  "hanukkah: 4 candles": "Chanukah Day 4",
  "hanukkah: 5 candles": "Chanukah Day 5",
  "hanukkah: 6 candles": "Chanukah Day 6",
  "hanukkah: 7 candles": "Chanukah Day 7",
  "hanukkah: 8 candles": "Chanukah Day 8",
  "hanukkah: 8th day": "Chanukah Day 8"
};
const toText = (value) => String(value ?? "").trim();
const normalizeEntryName = (value) =>
  toText(value)
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[\s_-]+/g, " ")
    .trim();

const getBaseSetId = (setId) => {
  if (setId === "mixedAsh") return "ashkenazi";
  if (setId === "mixedSep") return "sephardic";
  return setId;
};

const setDisplay = (element, showElement) => {
  element.style.display = showElement ? "block" : "none";
};

const holidayIds = ["chanukah", "roshChodesh", "succos", "fastDay", "shabbat", "purim", "fools", "holiday", "hallel", "belated"];

const clampSlideIndex = (index, length) => {
  if (!Number.isInteger(index) || length <= 0) return 0;
  return Math.max(0, Math.min(index, length - 1));
};

const readSavedState = () => {
  const rawState = localStorage.getItem(savedStateStorageKey);
  if (!rawState) return null;

  const parsedState = JSON.parse(rawState);
  return parsedState && typeof parsedState === "object" ? parsedState : null;
};

const saveState = () => {
  localStorage.setItem(
    savedStateStorageKey,
    JSON.stringify({
      button: currentSetId,
      index: currentSlideIndex
    })
  );
};

const showControls = () => {
  document.body.classList.add("controls-visible");
  clearTimeout(controlsHideTimeout);
  controlsHideTimeout = setTimeout(() => {
    document.body.classList.remove("controls-visible");
    controlsHideTimeout = null;
  }, 1800);
};

const hideControlsSoon = () => {
  clearTimeout(controlsHideTimeout);
  controlsHideTimeout = setTimeout(() => {
    document.body.classList.remove("controls-visible");
    controlsHideTimeout = null;
  }, 220);
};

const requestFullscreen = async () => {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Mirroring hosts can deny fullscreen; keep the windowed slideshow usable.
    }
  }
};

const getComboEntries = (combos, setId, dayId) => {
  if (!combos || typeof combos !== "object") return [];

  const setEntry = combos[setId] || combos.all;
  if (Array.isArray(setEntry)) return setEntry;
  if (!setEntry || typeof setEntry !== "object") return [];

  const dayEntry = setEntry[dayId] || setEntry.all;
  return Array.isArray(dayEntry) ? dayEntry : [];
};

const ensureButtonOption = (options, buttonId, label) => {
  if (options.some((option) => option.id === buttonId)) return options;
  return [...options, { id: buttonId, label, background: "" }];
};

const getUnmatchedEntries = (baseEntries, extraEntries) => {
  const baseNames = new Set(
    baseEntries
      .map((entry) => normalizeEntryName(entry?.name))
      .filter(Boolean)
  );

  return extraEntries.filter((entry) => {
    const entryName = normalizeEntryName(entry?.name);
    return !entryName || !baseNames.has(entryName);
  });
};

const buildMergedSetEntries = (primaryEntries, secondaryEntries) => [
  ...primaryEntries,
  ...getUnmatchedEntries(primaryEntries, secondaryEntries)
];

const getHechalSlideNumber = (entry) => {
  const match = normalizeEntryName(entry?.name).match(/^opening the hechal (\d+)$/);
  return match ? Number(match[1]) : null;
};

const isPlainHechalEntry = (entry) => normalizeEntryName(entry?.name) === "opening the hechal";

const getNumberedHechalEntries = (entries) =>
  entries
    .filter((entry) => getHechalSlideNumber(entry) !== null)
    .sort((firstEntry, secondEntry) => getHechalSlideNumber(firstEntry) - getHechalSlideNumber(secondEntry));

const ensureNumberedHechalEntries = (entries, fallbackEntries) => {
  const numberedHechalEntries = getNumberedHechalEntries(fallbackEntries);
  if (numberedHechalEntries.length < 2 || getNumberedHechalEntries(entries).length >= 2) return entries;

  const plainHechalIndex = entries.findIndex(isPlainHechalEntry);
  if (plainHechalIndex === -1) return entries;

  return [
    ...entries.slice(0, plainHechalIndex),
    ...numberedHechalEntries,
    ...entries.slice(plainHechalIndex + 1)
  ];
};

const buildDerivedMixedCombos = (combos) => {
  const ashkenaziCombos = combos?.ashkenazi;
  const sephardicCombos = combos?.sephardic;
  if (!ashkenaziCombos || !sephardicCombos) return combos || {};

  const dayIds = new Set([
    ...Object.keys(ashkenaziCombos || {}),
    ...Object.keys(sephardicCombos || {}),
    ...Object.keys(combos?.mixedAsh || {}),
    ...Object.keys(combos?.mixedSep || {})
  ]);

  const mixedAsh = {};
  const mixedSep = {};

  dayIds.forEach((dayId) => {
    const ashEntries = getComboEntries(combos, "ashkenazi", dayId);
    const sephardicEntries = getComboEntries(combos, "sephardic", dayId);
    const existingMixedAshEntries = getComboEntries(combos, "mixedAsh", dayId);
    const existingMixedSepEntries = getComboEntries(combos, "mixedSep", dayId);

    mixedAsh[dayId] = ensureNumberedHechalEntries(
      existingMixedAshEntries.length ? existingMixedAshEntries : buildMergedSetEntries(ashEntries, sephardicEntries),
      ashEntries
    );
    mixedSep[dayId] = ensureNumberedHechalEntries(
      existingMixedSepEntries.length ? existingMixedSepEntries : buildMergedSetEntries(sephardicEntries, ashEntries),
      sephardicEntries
    );
  });

  return {
    ...combos,
    mixedAsh,
    mixedSep
  };
};

const createEmptyHolidayFlags = () => ({
  chanukah: false,
  roshChodesh: false,
  succos: false,
  fastDay: false,
  shabbat: false,
  purim: false,
  fools: false,
  holiday: false,
  hallel: false,
  belated: false
});

const normalizeHolidayKey = (value) => {
  const rawValue = toText(value).toLowerCase();
  const isNegated = /^null[\s_-]/.test(rawValue);
  const baseValue = rawValue.replace(/^null[\s_-]+/, "");
  const normalized = baseValue.replace(/[\s_-]+/g, "");

  let holidayKey = "";
  if (["chanukah", "hanukkah"].includes(normalized)) holidayKey = "chanukah";
  else if (["roshchodesh", "roshhodesh"].includes(normalized)) holidayKey = "roshChodesh";
  else if (["succos", "sukkos", "succot", "sukkot"].includes(normalized)) holidayKey = "succos";
  else if (["fast", "fastday", "fastdays", "taanit", "taanit", "tzom"].includes(normalized)) holidayKey = "fastDay";
  else if (["shabbat", "shabbos"].includes(normalized)) holidayKey = "shabbat";
  else if (["purim", "shushanpurim"].includes(normalized)) holidayKey = "purim";
  else if (["fools", "aprilfools", "aprilfool"].includes(normalized)) holidayKey = "fools";
  else if (["holiday", "holidays", "yomtov", "yomimtovim"].includes(normalized)) holidayKey = "holiday";
  else if (["hallel"].includes(normalized)) holidayKey = "hallel";
  else if (["belated"].includes(normalized)) holidayKey = "belated";

  return holidayKey ? { key: holidayKey, negated: isNegated } : null;
};

const getRequestedHolidayKeys = (entry) => {
  if (!entry || typeof entry !== "object") return [];

  const requestedValues = []
    .concat(entry.holiday || [])
    .concat(entry.holidays || [])
    .concat(entry.holidayType || [])
    .concat(entry.holidayTypes || []);

  const normalizedRules = requestedValues.map(normalizeHolidayKey).filter(Boolean);
  return normalizedRules.filter(
    (rule, index, rules) => index === rules.findIndex((candidate) => candidate.key === rule.key && candidate.negated === rule.negated)
  );
};

const isHolidayEntryActive = (entry) => {
  const availability = toText(entry?.availability).toUpperCase();
  const isSaturday = currentDayId === "saturday" || activeHolidayFlags.shabbat;
  if (isSaturday) return availability === "S";

  if (availability) {
    const isHoliday = activeHolidayFlags.holiday;
    const isWeekday = currentDayId;
    if (availability === "A") return true;
    if (availability === "J" || availability === "T") {
      return isWeekday === "monday" || isWeekday === "thursday" || isHoliday;
    }
    if (availability === "N") {
      return ["sunday", "tuesday", "wednesday", "friday"].includes(isWeekday);
    }
    if (availability === "F") return isWeekday === "friday";
    if (availability === "H") return isHoliday;
    if (availability === "P") return activeHolidayFlags.purim;
    if (availability === "C") return activeHolidayFlags.chanukah;
    if (availability === "R") return activeHolidayFlags.roshChodesh;
    if (availability === "Y") return activeHolidayFlags.yomYerushalayim;
    if (availability === "G") return activeHolidayFlags.yomHaatzmaut;
    if (availability === "S") return false;
  }

  const requestedHolidayKeys = getRequestedHolidayKeys(entry);
  if (!requestedHolidayKeys.length) return true;
  return requestedHolidayKeys.every((rule) =>
    rule.negated ? !activeHolidayFlags[rule.key] : !!activeHolidayFlags[rule.key]
  );
};

const getBaseSlidesForCurrentSelection = () => {
  const templateDayId = activeHolidayFlags.chanukah && currentDayId !== "saturday"
    ? "monday"
    : currentDayId === "sunday"
    ? "tuesday"
    : currentDayId;

  return getComboEntries(slideCombos, currentSetId, templateDayId)
    .filter((entry) => currentDayId !== "sunday" || entry?.name !== "Yishtabach Explanation")
    .filter(isHolidayEntryActive);
};

const getSlidesForCurrentSelection = () => getBaseSlidesForCurrentSelection();

const getLabelById = (options, id) => options.find((option) => option.id === id)?.label || id;

const normalizeSlideEntry = (entry) => {
  if (Array.isArray(entry)) {
    return { slides: entry, background: "", overlay: "", name: "", title: "", logo: undefined, details: "", url: "", audio: "" };
  }

  if (entry && typeof entry === "object") {
    const slides = Array.isArray(entry.slides)
      ? entry.slides
      : Array.isArray(entry.images)
      ? entry.images
      : [entry];

    return {
      slides,
      background: entry.background || "",
      overlay: toText(entry.overlay || entry.image || entry.overlayImage),
      backgroundPageNumber: toText(entry.backgroundPageNumber),
      name: entry.name || "",
      title: entry.title || "",
      logo: Object.prototype.hasOwnProperty.call(entry, "logo") ? entry.logo : undefined,
      details: toText(entry.details),
      url: toText(entry.url || entry.link),
      audio: toText(entry.audio || entry.audioUrl || entry.audioSrc || entry.sound)
    };
  }

  return { slides: [entry], background: "", overlay: "", name: "", title: "", logo: undefined, details: "", url: "", audio: "" };
};

const namedBackgrounds = {
  "Blessing on Torah": "BlessingBook.png",
  "Daily Blessings": "SunHorizon.png",
  "Baruch Sh’amar": "Space.png",
  "Mizmor Letoda": "ThankYou.png",
  Ashrei: "Hands.png",
  "Haleluyah #1": "Blharp.png",
  "Haleluyah #3": "Blharp.png",
  "Haleluyah #5": "Blharp.png",
  "Vayevarech David": "OpenBook.png",
  "Az Yashir": "Tsunami.png",
  Yishtabach: "Yishtabash.png",
  Kadish: "LightShow.png",
  Barechu: "LightShow.png",
  "Yotzer Ohr": "LightShow.png",
  Kadosh: "LightShow.png",
  Baruch: "LightShow.png",
  "Birchot Kiryat Shema": "Mountain.png",
  "Sh’ma Yisrael": "Banner.png",
  Veyatziv: "Pyramid.png",
  Amidah: "Kotel.png",
  Hallel: "Shofar.png",
  "Bezet Yisrael": "Shofar.png",
  "Hashem Zecharanu": "Shofar.png",
  "Ma Ashiv": "Shofar.png",
  Hodu: "Shofar.png",
  Ana: "Shofar.png",
  Kedusha: "Kotel.png",
  Intentions: "Intentions.png",
  "Torah Reading": "Chosen.png",
  Torah: "Reading.png",
  Health: "Health.png",
  "Prayer for IDF": "IDF.png",
  "Returning the Torah": "Return.png",
  Charity: "Charity.png",
  "Uva Letzion": "Shofar.png",
  Aleinu: "War.png",
  "Ba’Aretz": "Land.mp4",
  Announcements: "Announcement.png",
  Mizmor: "Wall.png",
  Acheinu: "Wall.png",
  Shabbat: "Shabbat.png"
};

const getBackgroundForEntry = (entry) => {
  const namedBackground = namedBackgrounds[entry?.name];
  if (namedBackground) return `Backgrounds/${namedBackground}`;
  return entry?.background || dropdownBackgroundById[currentDayId] || buttonBackgroundById[currentSetId] || "";
};

const preloadBackground = (source) => {
  if (!source) return Promise.resolve(true);
  if (backgroundLoadCache.has(source)) return backgroundLoadCache.get(source);

  const loaded = new Promise((resolve) => {
    const image = new Image();
    image.onload = async () => {
      try {
        await image.decode();
      } catch {
        // A loaded image can still be displayed if decoding is unsupported.
      }
      resolve(true);
    };
    image.onerror = () => {
      backgroundLoadCache.delete(source);
      resolve(false);
    };
    image.src = source;
  });
  backgroundLoadCache.set(source, loaded);
  return loaded;
};

const prepareBackgroundLayer = async (source) => {
  if (source.toLowerCase().endsWith(".mp4")) {
    if (slideBackgroundVideoElement.getAttribute("src") !== source) {
      slideBackgroundVideoElement.src = source;
      slideBackgroundVideoElement.load();
    }
    slideBackgroundVideoElement.play().catch(() => {});
    return slideBackgroundVideoElement;
  }

  const activeLayer = slideBackgroundElements[activeBackgroundIndex];
  if (activeLayer.getAttribute("src") === source) return activeLayer;

  const nextIndex = 1 - activeBackgroundIndex;
  const nextLayer = slideBackgroundElements[nextIndex];
  if (!source) {
    nextLayer.removeAttribute("src");
    return nextLayer;
  }

  nextLayer.src = source;
  try {
    await nextLayer.decode();
  } catch {
    // Render the requested slide immediately even if a large local image is
    // still decoding. The browser will replace the layer as it finishes.
  }
  return nextLayer;
};

const getDominantLeftEdgeColor = (image) => {
  const sample = document.createElement("canvas");
  sample.width = 12;
  sample.height = 96;
  const context = sample.getContext("2d", { willReadFrequently: true });
  if (!context) return "#161f20";

  const stripWidth = Math.max(1, Math.round(image.naturalWidth * 0.03));
  context.drawImage(image, 0, 0, stripWidth, image.naturalHeight, 0, 0, sample.width, sample.height);

  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  const groups = new Map();
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 128) continue;
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const key = `${red >> 5},${green >> 5},${blue >> 5}`;
    const group = groups.get(key) || { count: 0, red: 0, green: 0, blue: 0 };
    group.count += 1;
    group.red += red;
    group.green += green;
    group.blue += blue;
    groups.set(key, group);
  }

  const dominant = [...groups.values()].sort((first, second) => second.count - first.count)[0];
  if (!dominant) return "#161f20";
  return `rgb(${Math.round(dominant.red / dominant.count)}, ${Math.round(dominant.green / dominant.count)}, ${Math.round(dominant.blue / dominant.count)})`;
};

const setSideColor = (image) => {
  const source = image.getAttribute("src");
  if (!source || !image.naturalWidth) {
    slideshowElement.style.setProperty("--side-color", "#161f20");
    return;
  }

  let color = edgeColorCache.get(source);
  if (!color) {
    try {
      color = getDominantLeftEdgeColor(image);
    } catch {
      color = "#161f20";
    }
    edgeColorCache.set(source, color);
  }
  slideshowElement.style.setProperty("--side-color", color);
};

const showBackgroundLayer = (layer) => {
  if (!layer) return;
  if (layer === slideBackgroundVideoElement) {
    slideBackgroundVideoElement.classList.add("is-active");
    slideBackgroundElements.forEach((element) => element.classList.remove("is-active"));
    return;
  }

  slideBackgroundVideoElement.classList.remove("is-active");
  const nextIndex = slideBackgroundElements.indexOf(layer);
  if (nextIndex === activeBackgroundIndex) return;

  layer.classList.add("is-active");
  slideBackgroundElements[activeBackgroundIndex].classList.remove("is-active");
  activeBackgroundIndex = nextIndex;
  setSideColor(layer);
};

const preloadNeighborBackgrounds = () => {
  const entries = getSlidesForCurrentSelection();
  if (entries.length < 2) return;
  for (const offset of [-1, 1]) {
    const entry = entries[(currentSlideIndex + offset + entries.length) % entries.length];
    void preloadBackground(getBackgroundForEntry(entry));
  }
};

const getDefaultTitle = () =>
  [getLabelById(buttonOptions, currentSetId), getLabelById(dropdownOptions, currentDayId)]
    .filter(Boolean)
    .join(" | ");

const getDefaultSlideName = (slideIndex) => {
  const setLabel = getLabelById(buttonOptions, currentSetId) || currentSetId || "Set";
  const dayLabel = getLabelById(dropdownOptions, currentDayId) || currentDayId || "Day";
  return `${setLabel} ${dayLabel} ${slideIndex + 1}`;
};

const getSlideTitle = (entry, slideIndex = currentSlideIndex) => {
  const explicitTitle = toText(entry?.title);
  if (explicitTitle) return explicitTitle;

  const setLabel = getLabelById(buttonOptions, currentSetId) || currentSetId || "Set";
  const dayLabel = getLabelById(dropdownOptions, currentDayId) || currentDayId || "Day";
  const dayShort = dayLabel.slice(0, 3);
  const formattedDay = dayShort ? `${dayShort[0].toUpperCase()}${dayShort.slice(1).toLowerCase()}` : "Day";
  return `${setLabel}-${formattedDay}-${slideIndex + 1}`;
};

const getSlideName = (entry, slideIndex) => {
  const explicitName = toText(entry?.name);
  if (explicitName) return explicitName;

  return getDefaultSlideName(slideIndex);
};

const getAnnouncementUrl = (entry) => {
  const rawUrl = toText(entry?.url || entry?.details);
  if (!rawUrl) return "";

  try {
    return new URL(rawUrl, window.location.href).href;
  } catch {
    return "";
  }
};

const getSlideAudioSource = (entry) => {
  const rawSource = toText(entry?.audio);
  const audioSource =
    rawSource && !/[/\\]$/.test(rawSource) && /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)([?#].*)?$/i.test(rawSource)
      ? rawSource
      : "";
  if (!audioSource) return "";

  try {
    return new URL(audioSource, window.location.href).href;
  } catch {
    return "";
  }
};

const getCurrentSlideAudioKey = () => [currentSetId, currentDayId, currentSlideIndex].join(":");

const getSlideAudioElement = () => {
  if (slideAudioElement) return slideAudioElement;

  slideAudioElement = new Audio();
  slideAudioElement.preload = "metadata";
  slideAudioElement.addEventListener("ended", () => {
    activeAudioSlideKey = "";
    updateAudioButtonState();
  });
  slideAudioElement.addEventListener("error", () => {
    activeAudioSlideKey = "";
    updateAudioButtonState();
  });
  slideAudioElement.addEventListener("pause", () => {
    if (!slideAudioElement.ended) return;
    activeAudioSlideKey = "";
    updateAudioButtonState();
  });
  return slideAudioElement;
};

const stopSlideAudio = () => {
  if (!slideAudioElement) return;
  slideAudioElement.pause();
  slideAudioElement.currentTime = 0;
  activeAudioSlideKey = "";
};

const updateAudioButtonState = () => {
  const audioSource = getSlideAudioSource(currentSlideEntry);
  const isActive = !!audioSource && activeAudioSlideKey === getCurrentSlideAudioKey();

  audioButton.disabled = !audioSource;
  audioButton.textContent = audioSource ? (isActive ? "🔇" : "🔊") : "⛔";
  audioButton.classList.toggle("active", isActive);
  audioButton.setAttribute("aria-pressed", isActive ? "true" : "false");
  audioButton.setAttribute(
    "aria-label",
    audioSource ? (isActive ? "Stop slide audio" : "Play slide audio") : "No audio attached to this slide"
  );
  audioButton.title = audioSource ? (isActive ? "Stop slide audio" : "Play slide audio") : "No audio attached to this slide";
};

const toggleCurrentSlideAudio = async () => {
  const audioSource = getSlideAudioSource(currentSlideEntry);
  if (!audioSource) return;

  if (activeAudioSlideKey === getCurrentSlideAudioKey()) {
    stopSlideAudio();
    updateAudioButtonState();
    return;
  }

  const audioElement = getSlideAudioElement();
  activeAudioSlideKey = getCurrentSlideAudioKey();
  audioElement.pause();
  audioElement.src = audioSource;
  audioElement.currentTime = 0;
  updateAudioButtonState();

  try {
    await audioElement.play();
  } catch {
    activeAudioSlideKey = "";
    updateAudioButtonState();
  }
};

const hasVisibleSlideText = (value) => {
  const text = toText(value);
  return text && text.toUpperCase() !== "N/A";
};

const isTorahEntry = (slides) => slides.some((value) => toText(value).toUpperCase() === "TORAH");

const parseParshaEntries = (items) =>
  Array.isArray(items)
    ? items
        .map((item) => ({
          name: toText(item?.name),
          ashkenazPage: toText(item?.ashkenaz_page),
          sephardiPage: toText(item?.sephardi_page),
          chabadPage: toText(item?.Chabad),
          translatedPage: toText(item?.translated)
        }))
        .filter((item) => item.name)
    : [];

const normalizeParshaName = (value) =>
  toText(value)
    .replace(/^Parashat\s+/i, "")
    .replace(/[’']/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ");

const applyParshaAlias = (name) => parshaNameAliases[normalizeParshaName(name)] || normalizeParshaName(name);

const findParshaEntryByName = (name) => {
  const normalizedName = applyParshaAlias(name);
  if (!normalizedName) return null;

  const exactMatch = parshaEntries.find((entry) => normalizeParshaName(entry.name) === normalizedName);
  if (exactMatch) return exactMatch;

  const combinedMatch = normalizedName
    .split("-")
    .map((part) => applyParshaAlias(part))
    .find((part) => part);

  if (!combinedMatch) return null;
  return parshaEntries.find((entry) => normalizeParshaName(entry.name) === combinedMatch) || null;
};

const getSelectedParsha = () => parshaEntries.find((entry) => entry.name === selectedParshaName) || null;

const getTorahSlidesForSelectedParsha = () => {
  const parsha = getSelectedParsha();
  if (!parsha) return null;

  if (currentSetId === "mixedAsh" || currentSetId === "mixedSep") {
    return [parsha.ashkenazPage, parsha.sephardiPage, parsha.chabadPage, parsha.translatedPage];
  }

  if (currentSetId === "ashkenazi") {
    return [parsha.ashkenazPage, parsha.chabadPage, parsha.translatedPage];
  }

  if (currentSetId === "sephardic") {
    return [parsha.sephardiPage, parsha.chabadPage, parsha.translatedPage];
  }

  return null;
};

const formatDateForApi = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatMonthDay = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
};

const addDays = (date, days) => {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
};

const shiftApiDate = (dateText, days) => {
  const date = new Date(`${dateText}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getLocalDate = (date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: holidayLocation.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);

const getLocalWeekday = (date) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: holidayLocation.timeZone,
    weekday: "long"
  }).format(date).toLowerCase();

const getMiamiHolidayItems = async () => {
  if (holidayItemsPromise) return holidayItemsPromise;

  const effectiveNow = getEffectiveNow();
  const date = getLocalDate(effectiveNow);
  const start = shiftApiDate(date, -2);
  const end = shiftApiDate(date, 2);
  const requestUrl = `${holidayApiBaseUrl}?v=1&cfg=json&start=${start}&end=${end}&maj=on&min=on&mod=on&nx=on&mf=on&ss=on&c=off&geo=${holidayLocation.geo}&geonameid=${holidayLocation.geonameid}&M=on&s=off`;

  holidayItemsPromise = fetch(requestUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Holiday lookup failed with status ${response.status}`);
      return response.json();
    })
    .then((data) => (Array.isArray(data?.items) ? data.items : []))
    .catch((error) => {
      holidayItemsPromise = null;
      throw error;
    });

  return holidayItemsPromise;
};

const getStartedHolidayItems = async () => {
  const now = getEffectiveNow();
  const activeWindowStart = new Date(now.getTime() - 26 * 60 * 60 * 1000);
  const items = await getMiamiHolidayItems();
  return items
    .filter((item) => {
      const timestamp = new Date(item?.date);
      return !Number.isNaN(timestamp.getTime()) && timestamp <= now && timestamp >= activeWindowStart;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
};

const normalizeDateOverride = (value) => {
  const match = toText(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return "";

  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

const getDateTimeOverride = () => {
  const params = new URLSearchParams(window.location.search);
  const rawDateTime =
    toText(params.get("datetime")) || toText(params.get("dt")) || toText(params.get("dateTime")) || "";

  if (!rawDateTime) return "";

  const parsedDate = new Date(rawDateTime);
  return Number.isNaN(parsedDate.getTime()) ? "" : rawDateTime;
};

const weekdayByIndex = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const getEffectiveNow = () => {
  const overrideDateTime = getDateTimeOverride();
  if (overrideDateTime) {
    const parsedDateTime = new Date(overrideDateTime);
    return Number.isNaN(parsedDateTime.getTime()) ? new Date() : parsedDateTime;
  }

  const params = new URLSearchParams(window.location.search);
  const overrideDate = normalizeDateOverride(params.get("date"));
  if (!overrideDate) {
    return new Date();
  }

  const parsedDate = new Date(`${overrideDate}T12:00:00`);
  return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
};

const resolveCurrentDayId = () => {
  const params = new URLSearchParams(window.location.search);
  const dayOverride = toText(params.get("day")).toLowerCase();
  if (dayOverride && dropdownOptions.some((option) => option.id === dayOverride)) {
    return dayOverride;
  }

  const derivedDay = weekdayByIndex[getEffectiveNow().getDay()] || "";
  if (derivedDay === "sunday" || derivedDay === "saturday") {
    return derivedDay;
  }
  if (dropdownOptions.some((option) => option.id === derivedDay)) {
    return derivedDay;
  }

  return "";
};

const resolveCurrentParsha = async () => {
  const today = getEffectiveNow();
  const start = formatDateForApi(today);
  const end = formatDateForApi(addDays(today, 21));
  const requestUrl = `${parshaApiBaseUrl}?v=1&cfg=json&start=${start}&end=${end}&s=on&i=off&maj=off&min=off&mod=off&nx=off&mf=off&ss=off&c=off&leyning=off`;

  const response = await fetch(requestUrl);
  if (!response.ok) {
    throw new Error(`Parsha lookup failed with status ${response.status}`);
  }

  const data = await response.json();
  const parshaItems = Array.isArray(data?.items) ? data.items.filter((item) => item?.category === "parashat") : [];
  if (!parshaItems.length) return null;

  const upcomingParsha = parshaItems.find((item) => toText(item?.date) >= start) || parshaItems[0];
  const lookupName = normalizeParshaName(upcomingParsha?.title);
  const matchedEntry = findParshaEntryByName(lookupName);

  return {
    entry: matchedEntry,
    label: lookupName
  };
};

const resolveCurrentTorahReading = async () => {
  try {
    const items = await getStartedHolidayItems();
    const hanukkahItem = [...items].reverse().find((item) => {
      const title = normalizeHolidayTitle(item?.title || item?.title_orig);
      return title.includes("chanukah") || title.includes("hanukkah");
    });

    if (hanukkahItem) {
      const holidayTitle = normalizeHolidayTitle(hanukkahItem?.title || hanukkahItem?.title_orig);
      const hanukkahName = hanukkahTorahNameByHolidayTitle[holidayTitle];
      const matchedEntry = hanukkahName ? findParshaEntryByName(hanukkahName) : null;

      if (matchedEntry) {
        return {
          entry: matchedEntry,
          label: matchedEntry.name
        };
      }
    }

    const isRoshChodesh = items.some((item) => normalizeHolidayTitle(item?.title || item?.title_orig) === "rosh chodesh");
    if (isRoshChodesh) {
      const matchedEntry = findParshaEntryByName("Rosh Chodesh");
      if (matchedEntry) {
        return {
          entry: matchedEntry,
          label: matchedEntry.name
        };
      }
    }
  } catch {
    // Fall back to the weekly parsha lookup below.
  }

  return resolveCurrentParsha();
};

const normalizeHolidayTitle = (value) =>
  toText(value)
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, " ");

const resolveActiveHolidays = async () => {
  const today = getEffectiveNow();
  const monthDay = getLocalDate(today).slice(5);
  const items = await getStartedHolidayItems();
  const nextHolidayFlags = createEmptyHolidayFlags();
  nextHolidayFlags.shabbat = getLocalWeekday(today) === "saturday";
  const holidayTerms = [
    "chanukah",
    "hanukkah",
    "rosh chodesh",
    "purim",
    "sukkot",
    "sukkos",
    "succot",
    "succos",
    "pesach",
    "passover",
    "shavuot",
    "shavuos",
    "rosh hashana",
    "rosh hashanah",
    "yom kippur",
    "tu bishvat",
    "tu b'shvat",
    "lag baomer",
    "lag b'omer",
    "yom haatzmaut",
    "yom ha'atzmaut",
    "yom yerushalayim"
  ];
  const hallelTerms = [
    "chanukah",
    "hanukkah",
    "rosh chodesh",
    "sukkot",
    "sukkos",
    "succot",
    "succos",
    "pesach",
    "passover",
    "shavuot",
    "shavuos",
    "yom haatzmaut",
    "yom ha'atzmaut",
    "yom yerushalayim"
  ];

  items.forEach((item) => {
    const title = normalizeHolidayTitle(item?.title || item?.title_orig);
    const category = toText(item?.category).toLowerCase();
    const subcategory = toText(item?.subcat).toLowerCase();

    if (holidayTerms.some((term) => title.includes(term))) {
      nextHolidayFlags.holiday = true;
    }

    if (hallelTerms.some((term) => title.includes(term))) {
      nextHolidayFlags.hallel = true;
    }

    if (category === "roshchodesh") {
      nextHolidayFlags.roshChodesh = true;
      nextHolidayFlags.holiday = true;
      nextHolidayFlags.hallel = true;
    }

    if (subcategory === "fast") {
      nextHolidayFlags.fastDay = true;
    }

    if (title.includes("shabbat") || title.includes("shabbos")) {
      nextHolidayFlags.holiday = true;
    }

    if (title.includes("chanukah") || title.includes("hanukkah")) {
      nextHolidayFlags.chanukah = true;
      nextHolidayFlags.holiday = true;
      nextHolidayFlags.hallel = true;
    }

    if (title.includes("yom yerushalayim")) {
      nextHolidayFlags.yomYerushalayim = true;
      nextHolidayFlags.holiday = true;
    }

    if (title.includes("yom haatzmaut") || title.includes("yom ha'atzmaut")) {
      nextHolidayFlags.yomHaatzmaut = true;
      nextHolidayFlags.holiday = true;
    }

    if (title.includes("purim")) {
      nextHolidayFlags.purim = true;
      nextHolidayFlags.holiday = true;
    }

    if (["sukkot", "sukkos", "succot", "succos"].some((term) => title.includes(term))) {
      nextHolidayFlags.succos = true;
      nextHolidayFlags.holiday = true;
      nextHolidayFlags.hallel = true;
    }
  });

  if (monthDay === "04-01") {
    nextHolidayFlags.fools = true;
  }

  if (monthDay === "12-11") {
    nextHolidayFlags.belated = true;
  }

  return nextHolidayFlags;
};

const setSlideTitle = (titleText) => {
  const title = toText(titleText);
  const scriptRuns = /(\p{Script=Hebrew}+|(?:\p{Script=Latin}\p{Mark}*)+)/u;
  const titleParts = title.split(scriptRuns).map((part, index) => {
    if (index % 2 === 0) return part;

    const span = document.createElement("span");
    span.className = /^\p{Script=Hebrew}/u.test(part) ? "slide-title-hebrew" : "slide-title-latin";
    span.textContent = part;
    return span;
  });
  slideTitleElement.replaceChildren(...titleParts);
  setDisplay(slideTitleElement, !!title);
};

const setSlideLogo = (logoSource) => {
  const source = toText(logoSource);
  if (source) {
    slideLogoElement.src = source;
    setDisplay(slideLogoElement, true);
    return;
  }
  slideLogoElement.removeAttribute("src");
  setDisplay(slideLogoElement, false);
};

const updateNavigationButtonLabels = () => {
  const slidesForSelection = getSlidesForCurrentSelection();
  if (!slidesForSelection.length) {
    previousButton.textContent = "Prev";
    previousButton.setAttribute("aria-label", "Previous slide");
    nextButton.textContent = "Next";
    nextButton.setAttribute("aria-label", "Next slide");
    return;
  }

  const previousIndex = (currentSlideIndex - 1 + slidesForSelection.length) % slidesForSelection.length;
  const nextIndex = (currentSlideIndex + 1) % slidesForSelection.length;
  const previousEntry = normalizeSlideEntry(slidesForSelection[previousIndex]);
  const nextEntry = normalizeSlideEntry(slidesForSelection[nextIndex]);
  const previousSlideName = getSlideName(previousEntry, previousIndex);
  const nextSlideName = getSlideName(nextEntry, nextIndex);

  previousButton.textContent = previousSlideName || "Prev";
  previousButton.setAttribute("aria-label", previousSlideName ? `Previous slide: ${previousSlideName}` : "Previous slide");
  nextButton.textContent = nextSlideName || "Next";
  nextButton.setAttribute("aria-label", nextSlideName ? `Next slide: ${nextSlideName}` : "Next slide");
};

const setSiddurImage = (imageElement, imageSource) => {
  if (imageSource) {
    const sourceAliases = {
      "images/Ashdur.png": "Images/Ashkidur.png",
      "images/Sephardur.png": "Images/Sephardur.png",
      "images/Transdur.png": "Images/Trans.png",
      "images/Annodur.png": "Images/Chabadur.png"
    };
    imageElement.src = sourceAliases[imageSource] || imageSource;
    setDisplay(imageElement, true);
    return;
  }
  imageElement.removeAttribute("src");
  setDisplay(imageElement, false);
};

const isValidPageNumber = (value) => {
  if (value == null) return false;
  if (typeof value === "number") return Number.isFinite(value);

  const text = toText(value);
  return text && text.toUpperCase() !== "N/A" && /^\d+(\s*-\s*\d+)?$/.test(text);
};

const getActiveSiddurSlots = () => {
  const activeBaseSetId = getBaseSetId(currentSetId);
  const ashkenaziSiddurSource = siddurSettings.siddur1?.ashkenazi || "";
  const sephardicSiddurSource = siddurSettings.siddur1?.sephardic || "";
  const siddur1Source = siddurSettings.siddur1?.[activeBaseSetId] || "";
  const siddur2Source = siddurSettings.siddur2 || "";
  const siddur3Source = siddurSettings.siddur3 || "";
  const siddur4Source = siddurSettings.siddur4 || "";

  if (currentSetId === "mixedAsh" || currentSetId === "mixedSep") {
    return [
      { element: siddurSlot1Element, source: ashkenaziSiddurSource },
      { element: siddurSlot4Element, source: sephardicSiddurSource || siddur4Source },
      { element: siddurSlot2Element, source: siddur2Source },
      { element: siddurSlot3Element, source: siddur3Source }
    ];
  }

  if (["ashkenazi", "sephardic"].includes(currentSetId)) {
    return [
      { element: siddurSlot1Element, source: siddur1Source },
      { element: siddurSlot2Element, source: siddur2Source },
      { element: siddurSlot3Element, source: siddur3Source }
    ];
  }

  return [];
};

const clearAllSiddurs = () => {
  allSiddurElements.forEach((element) => setSiddurImage(element, ""));
};

const sizeSlideCanvas = () => {
  const rect = slideshowElement.getBoundingClientRect();
  slideCanvasElement.style.setProperty("--canvas-scale", Math.max(0.001, Math.min(rect.width / 1920, rect.height / 1080)));
};

const renderCurrentSlide = (preparedBackgroundLayer) => {
  const slidesForSelection = getSlidesForCurrentSelection();

  if (!slidesForSelection.length) {
    currentSlideEntry = null;
    slideImageElement.removeAttribute("src");
    setDisplay(slideImageElement, false);
    slideImageElement.classList.remove("is-barechu", "is-kadish", "is-small-overlay", "is-kedusha", "is-amidah");
    slideNumberElement.textContent = "0 0 0";
    slideCounterElement.textContent = "0 / 0";

    showBackgroundLayer(preparedBackgroundLayer);
    slideCanvasElement.dataset.backgroundPage = "";
    sizeSlideCanvas();
    slideshowElement.classList.remove("is-clickable");

    setSlideTitle(getDefaultTitle());
    setSlideLogo(brandingSettings.logo);
    clearAllSiddurs();
    updateAudioButtonState();
    updateNavigationButtonLabels();
    saveState();
    return;
  }

  currentSlideIndex = clampSlideIndex(currentSlideIndex, slidesForSelection.length);

  const currentEntry = normalizeSlideEntry(slidesForSelection[currentSlideIndex]);
  currentSlideEntry = currentEntry;
  let slideValues = Array.isArray(currentEntry.slides) ? currentEntry.slides : [currentEntry.slides];
  const entryIsTorah = isTorahEntry(slideValues);

  if (entryIsTorah) {
    const parshaSlides = getTorahSlidesForSelectedParsha();
    if (parshaSlides?.length) {
      slideValues = parshaSlides;
    }
  }

  const slideTextValues = slideValues.map((value) => toText(value));

  slideImageElement.removeAttribute("src");
  setDisplay(slideImageElement, false);
  slideImageElement.classList.remove("is-barechu", "is-kadish", "is-small-overlay", "is-kedusha", "is-amidah");

  slideNumberElement.innerHTML = slideTextValues
    .map((value) => {
      const showValue = hasVisibleSlideText(value);
      const className = showValue ? "slide-digit" : "slide-digit is-empty";
      return `<span class="${className}">${showValue ? value : ""}</span>`;
    })
    .join("");

  slideCounterElement.textContent = `${currentSlideIndex + 1} / ${slidesForSelection.length}`;

  const backgroundImage = getBackgroundForEntry(currentEntry);
  if (currentEntry.overlay) {
    slideImageElement.src = currentEntry.overlay;
    slideImageElement.alt = `${currentEntry.name || "Slide"} overlay`;
    slideImageElement.classList.toggle("is-barechu", currentEntry.name === "Barechu");
    slideImageElement.classList.toggle("is-kadish", currentEntry.name === "Kadish");
    slideImageElement.classList.toggle(
      "is-small-overlay",
      ["Kadosh", "Baruch", "Hodu", "Ana", "Mizmor", "Acheinu"].includes(currentEntry.name)
    );
    slideImageElement.classList.toggle("is-kedusha", currentEntry.name === "Kedusha");
    slideImageElement.classList.toggle("is-amidah", currentEntry.name === "Amidah");
    setDisplay(slideImageElement, true);
  }
  showBackgroundLayer(preparedBackgroundLayer);
  // This full-text image has a baked-in page label. Preserve the Sephardic
  // reference from the original slide with a label scaled to the image.
  slideCanvasElement.dataset.backgroundPage = currentEntry.backgroundPageNumber || "";
  sizeSlideCanvas();
  slideshowElement.classList.toggle("is-clickable", !!getAnnouncementUrl(currentEntry));

  const baseTitle = getSlideTitle(currentEntry, currentSlideIndex);
  const parshaTitle = activeParshaLabel || selectedParshaName;
  const isParshaReadingSlide = ["backgrounds/30.png", "Backgrounds/Chosen.png"].includes(backgroundImage);
  const titleText = entryIsTorah && isParshaReadingSlide && parshaTitle
    ? `${baseTitle || "Torah"}\nParsha: ${parshaTitle}`
    : baseTitle;
  slideTitleElement.classList.toggle("is-parsha-reading", entryIsTorah && isParshaReadingSlide && !!parshaTitle);
  setSlideTitle(titleText);
  setSlideLogo(currentEntry.logo !== undefined ? currentEntry.logo : brandingSettings.logo);

  const siddurSlots = getActiveSiddurSlots();
  const slotCount = siddurSlots.length;
  slideNumberElement.style.setProperty("--slot-count", slotCount || 3);
  const activeSlotElements = new Set(siddurSlots.map((slot) => slot.element));

  allSiddurElements.forEach((element) => {
    element.style.removeProperty("--slot-index");
    element.style.removeProperty("--slot-count");
    element.style.removeProperty("left");

    if (!activeSlotElements.has(element)) {
      setSiddurImage(element, "");
    }
  });

  siddurSlots.forEach(({ element, source }, slotIndex) => {
    const validSource = isValidPageNumber(slideValues[slotIndex]) ? source : "";
    setSiddurImage(element, validSource);
    if (!validSource) return;

    element.style.setProperty("--slot-index", slotIndex);
    element.style.setProperty("--slot-count", slotCount);
    element.style.left = `${10 + ((slotIndex + 0.5) * 80) / slotCount}%`;
  });

  updateAudioButtonState();
  updateNavigationButtonLabels();
  saveState();
  preloadNeighborBackgrounds();
};

const updateSlide = async ({ animate = true } = {}) => {
  const updateToken = ++slideUpdateToken;
  const shouldAnimate = animate && hasRenderedAtLeastOnce;
  clearTimeout(slideTransitionTimeout);
  slideshowElement.classList.remove("transitioning");

  const targetEntry = getSlidesForCurrentSelection()[currentSlideIndex];
  const preparedBackgroundLayer = await prepareBackgroundLayer(getBackgroundForEntry(targetEntry));
  if (updateToken !== slideUpdateToken) return;
  if (!preparedBackgroundLayer) return;

  if (!shouldAnimate) {
    renderCurrentSlide(preparedBackgroundLayer);
    hasRenderedAtLeastOnce = true;
    return;
  }

  slideshowElement.classList.add("transitioning");
  slideTransitionTimeout = setTimeout(() => {
    if (updateToken !== slideUpdateToken) return;
    renderCurrentSlide(preparedBackgroundLayer);
    requestAnimationFrame(() => slideshowElement.classList.remove("transitioning"));
    slideTransitionTimeout = null;
  }, 130);
};

const updateActiveSetButton = () => {
  setButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.set === currentSetId);
  });
  slideshowElement.classList.toggle(
    "is-mixed",
    currentSetId === "mixedAsh" || currentSetId === "mixedSep"
  );
};

const ensureCurrentDayIsValid = () => {
  if (currentDayId === "sunday" || currentDayId === "saturday") return;
  if (slideCombos[currentSetId]?.[currentDayId]) return;

  const availableDays = Object.keys(slideCombos[currentSetId] || {});
  currentDayId = availableDays[0] || dropdownOptions[0]?.id || "";
};

const changeSet = (setId) => {
  if (!slideCombos[setId]) return;
  stopSlideAudio();
  currentSetId = setId;
  currentSlideIndex = 0;
  ensureCurrentDayIsValid();
  updateActiveSetButton();
  updateSlide();
};

slideshowElement.addEventListener("click", (event) => {
  if (event.target.closest(".nav") || event.target.closest(".audio-toggle")) return;

  const announcementUrl = getAnnouncementUrl(currentSlideEntry);
  if (!announcementUrl) return;

  window.open(announcementUrl, "_blank", "noopener,noreferrer");
});

const stepSlide = (direction) => {
  const slidesForSelection = getSlidesForCurrentSelection();
  if (!slidesForSelection.length) return;

  stopSlideAudio();
  currentSlideIndex = (currentSlideIndex + direction + slidesForSelection.length) % slidesForSelection.length;
  updateSlide();
};

setButtons.forEach((button) => {
  button.addEventListener("click", () => changeSet(button.dataset.set));
});

previousButton.addEventListener("click", () => stepSlide(-1));
nextButton.addEventListener("click", () => stepSlide(1));
audioButton.addEventListener("click", toggleCurrentSlideAudio);

fullscreenButton.addEventListener("click", () => {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    requestFullscreen();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") stepSlide(-1);
  if (event.key === "ArrowRight") stepSlide(1);
  if (event.key === "ArrowUp") stepSlide(-1);
  if (event.key === "ArrowDown") stepSlide(1);
  if (event.key === "PageUp") {
    event.preventDefault();
    stepSlide(-1);
  }
  if (event.key === "PageDown") {
    event.preventDefault();
    stepSlide(1);
  }

  if (event.key === " " || event.code === "Space" || event.key === "Spacebar") {
    event.preventDefault();
    stepSlide(1);
  }
});

window.addEventListener("resize", () => {
  sizeSlideCanvas();
});

document.addEventListener("mousemove", (event) => {
  if (event.clientY <= 80) showControls();
  else hideControlsSoon();
});

document.addEventListener(
  "touchstart",
  (event) => {
    if (event.touches?.[0] && event.touches[0].clientY <= 90) {
      showControls();
    }
  },
  { passive: true }
);

document.addEventListener("click", requestFullscreen, { once: true });
document.addEventListener("keydown", requestFullscreen, { once: true });
document.addEventListener("fullscreenchange", () => {
  sizeSlideCanvas();
});

const parseOptions = (items) =>
  Array.isArray(items)
    ? items.map((item) => ({
        id: typeof item === "string" ? item : item.id || item.value || "",
        label: typeof item === "string" ? item : item.label || item.id || item.value || "",
        background: typeof item === "string" ? "" : item.background || ""
      }))
    : [];

const initializeFromSlidesData = async () => {
  setButtons.forEach((button) => {
    button.disabled = !slideCombos[button.dataset.set];
  });

  selectedParshaName = parshaEntries[0]?.name || "";
  activeParshaLabel = selectedParshaName;

  try {
    const currentParsha = await resolveCurrentTorahReading();
    if (currentParsha?.entry?.name) {
      selectedParshaName = currentParsha.entry.name;
      activeParshaLabel = currentParsha.entry.name;
    }
    if (!currentParsha?.entry?.name && currentParsha?.label) {
      activeParshaLabel = currentParsha.label;
    } else if (!currentParsha?.entry?.name) {
      activeParshaLabel = selectedParshaName;
    }
  } catch {
    activeParshaLabel = selectedParshaName;
  }

  const savedState = readSavedState();
  const firstAvailableSet = buttonOptions[0]?.id || Object.keys(slideCombos)[0] || "";
  const savedSet = typeof savedState?.button === "string" ? savedState.button : "";

  currentSetId = slideCombos[savedSet] ? savedSet : firstAvailableSet;
  currentDayId = resolveCurrentDayId() || dropdownOptions[0]?.id || "";

  ensureCurrentDayIsValid();
  currentSlideIndex = clampSlideIndex(savedState?.index, getSlidesForCurrentSelection().length);
  updateActiveSetButton();
  updateSlide();
};

Promise.all([
  fetch("slides.json").then((response) => response.json()),
  fetch("parsha.json")
    .then((response) => response.json())
    .catch(() => []),
  resolveActiveHolidays().catch(() => createEmptyHolidayFlags())
])
  .then(async ([slidesData, parshaData, holidayFlags]) => {
    buttonOptions = parseOptions(slidesData.buttons);
    buttonOptions = ensureButtonOption(buttonOptions, "mixedAsh", "MixedAsh");
    buttonOptions = ensureButtonOption(buttonOptions, "mixedSep", "MixedSep");
    dropdownOptions = parseOptions(slidesData.dropdowns);

    buttonBackgroundById = buttonOptions.reduce((map, option) => {
      if (option.id && option.background) map[option.id] = option.background;
      return map;
    }, {});

    dropdownBackgroundById = dropdownOptions.reduce((map, option) => {
      if (option.id && option.background) map[option.id] = option.background;
      return map;
    }, {});

    slideCombos = buildDerivedMixedCombos(slidesData.combos || {});
    siddurSettings = {
      siddur1: {
        ...(slidesData.siddurs?.siddur1 || { ashkenazi: "", sephardic: "" }),
        mixedAsh:
          slidesData.siddurs?.siddur1?.mixedAsh ||
          slidesData.siddurs?.siddur1?.ashkenazi ||
          "",
        mixedSep:
          slidesData.siddurs?.siddur1?.mixedSep ||
          slidesData.siddurs?.siddur1?.sephardic ||
          ""
      },
      siddur2: slidesData.siddurs?.siddur2 || "",
      siddur3: slidesData.siddurs?.siddur3 || "",
      siddur4: slidesData.siddurs?.siddur4 || ""
    };
    brandingSettings = {
      title: slidesData.branding?.title || "",
      logo: slidesData.branding?.logo || ""
    };
    parshaEntries = parseParshaEntries(parshaData);
    activeHolidayFlags = holidayFlags;

    if (buttonOptions.length) {
      const labelBySetId = new Map(buttonOptions.map((option) => [option.id, option.label]));
      setButtons.forEach((button) => {
        const label = labelBySetId.get(button.dataset.set);
        if (label) button.textContent = label;
      });
    }

    await initializeFromSlidesData();
  })
  .catch(() => {
    buttonOptions = [];
    dropdownOptions = [];
    slideCombos = {};
    parshaEntries = [];
    activeHolidayFlags = createEmptyHolidayFlags();
    updateSlide();
  });
