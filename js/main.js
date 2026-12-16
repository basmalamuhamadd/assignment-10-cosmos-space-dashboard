
// put your api key here
const NASA_API_KEY = "DEMO_KEY";

const APOD_URL = "https://api.nasa.gov/planetary/apod";
const LAUNCHES_URL = "https://lldev.thespacedevs.com/2.3.0/launches/upcoming/";
const PLANETS_URL = "https://solar-system-opendata-proxy.vercel.app/api/planets";

const KM_PER_AU = 149597870.7;

let planets = [];
let launches = [];

const $ = (id) => document.getElementById(id);

// to avoid html inside api text
function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toInputDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function errorBox(message, extraClasses = "py-12") {
  return `
    <div class="col-span-full text-center ${extraClasses}">
      <i class="fas fa-exclamation-triangle text-red-400 text-5xl mb-4"></i>
      <p class="text-slate-400 text-lg">${message}</p>
      <p class="text-slate-500 text-sm mt-2">Please try again later</p>
    </div>`;
}

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// navigation
function showSection(name) {
  document.querySelectorAll(".app-section").forEach((section) => {
    section.classList.toggle("hidden", section.dataset.section !== name);
  });

  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.section === name;
    link.classList.toggle("bg-blue-500/10", active);
    link.classList.toggle("text-blue-400", active);
    link.classList.toggle("text-slate-300", !active);
    link.classList.toggle("hover:bg-slate-800", !active);
  });

  window.scrollTo(0, 0);
}

function openSidebar() {
  $("sidebar").classList.add("sidebar-open");
  if (!document.querySelector(".sidebar-overlay")) {
    const overlay = document.createElement("div");
    overlay.className = "sidebar-overlay lg:hidden";
    overlay.addEventListener("click", closeSidebar);
    document.body.appendChild(overlay);
  }
}

function closeSidebar() {
  $("sidebar").classList.remove("sidebar-open");
  document.querySelector(".sidebar-overlay")?.remove();
}

function initNavigation() {
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showSection(link.dataset.section);
      history.replaceState(null, "", `#${link.dataset.section}`);
      closeSidebar();
    });
  });

  $("sidebar-toggle").addEventListener("click", (e) => {
    e.stopPropagation();
    $("sidebar").classList.contains("sidebar-open") ? closeSidebar() : openSidebar();
  });

  // open section from url hash
  const fromHash = location.hash.slice(1);
  const valid = ["today-in-space", "launches", "planets"];
  showSection(valid.includes(fromHash) ? fromHash : "today-in-space");
}

function setApodLoading(html) {
  const loading = $("apod-loading");
  loading.innerHTML =
    html ||
    `<i class="fas fa-spinner fa-spin text-4xl text-blue-400 mb-4"></i>
     <p class="text-slate-400">Loading today's image...</p>`;
  loading.classList.remove("hidden");
  $("apod-image").classList.add("hidden");
  $("apod-video").classList.add("hidden");
  $("apod-video").innerHTML = "";
  $("apod-overlay").classList.add("hidden");
}

function showApodError(message) {
  setApodLoading(`
    <i class="fas fa-exclamation-triangle text-4xl text-red-400 mb-4"></i>
    <p class="text-slate-400">${message}</p>
    <p class="text-slate-500 text-sm mt-2">Please try again later</p>`);
}

async function loadApod(date = null) {
  setApodLoading();

  let url = `${APOD_URL}?api_key=${NASA_API_KEY}`;
  if (date) url += `&date=${date}`;

  try {
    const data = await getJSON(url);
    renderApod(data);
  } catch (error) {
    console.error("APOD error:", error);
    showApodError("Failed to load the picture of the day");
    $("apod-date").textContent = "Astronomy Picture of the Day - Unavailable";
    $("apod-title").textContent = "Picture unavailable";
    $("apod-date-detail").innerHTML = `<i class="far fa-calendar mr-2"></i>${date || "Today"}`;
    $("apod-date-info").textContent = date || "Today";
    $("apod-explanation").textContent =
      "NASA's APOD service didn't respond. Try again in a moment or pick another date.";
  }
}

function renderApod(data) {
  const prettyDate = new Date(data.date + "T00:00:00").toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  $("apod-date").textContent = `Astronomy Picture of the Day - ${prettyDate}`;
  $("apod-date-detail").innerHTML = `<i class="far fa-calendar mr-2"></i>${prettyDate}`;
  $("apod-date-info").textContent = prettyDate;
  $("apod-title").textContent = data.title;
  $("apod-explanation").textContent = data.explanation;
  $("apod-media-type").textContent = data.media_type === "video" ? "Video" : "Image";

  const copyright = $("apod-copyright");
  if (data.copyright) {
    copyright.innerHTML = `<i class="fas fa-copyright mr-1"></i>Copyright: ${escapeHTML(data.copyright.trim())}`;
    copyright.classList.remove("hidden");
  } else {
    copyright.classList.add("hidden");
  }

  if (data.media_type === "image") {
    const img = $("apod-image");
    img.onload = () => {
      $("apod-loading").classList.add("hidden");
      img.classList.remove("hidden");
      $("apod-overlay").classList.remove("hidden");
    };
    img.onerror = () => showApodError("Failed to load image");
    img.alt = data.title;
    img.src = data.url;
    $("apod-hd-link").href = data.hdurl || data.url;
  } else if (data.media_type === "video") {
    $("apod-loading").classList.add("hidden");
    const video = $("apod-video");
    video.innerHTML = `<iframe src="${escapeHTML(data.url)}" class="w-full h-full" frameborder="0" allowfullscreen></iframe>`;
    video.classList.remove("hidden");
  } else {
    showApodError("This day's media type can't be displayed");
  }
}

function initApodControls() {
  const input = $("apod-date-input");
  const wrapper = input.closest(".date-input-wrapper");
  const today = toInputDate(new Date());

  const updateLabel = (value) => {
    const label = value
      ? new Date(value + "T00:00:00").toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "Select a date";
    wrapper.setAttribute("data-date", label);
  };

  input.max = today;
  input.value = today;
  updateLabel(today);

  input.addEventListener("change", () => updateLabel(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && input.value) loadApod(input.value);
  });

  $("load-date-btn").addEventListener("click", () => {
    if (input.value) loadApod(input.value);
  });

  $("today-apod-btn").addEventListener("click", () => {
    input.value = today;
    updateLabel(today);
    loadApod();
  });
}

const STATUS_STYLES = {
  Go: { badge: "bg-green-500/20 text-green-400", solid: "bg-green-500/90" },
  Success: { badge: "bg-green-500/20 text-green-400", solid: "bg-green-500/90" },
  TBD: { badge: "bg-yellow-500/20 text-yellow-400", solid: "bg-yellow-500/90" },
  TBC: { badge: "bg-yellow-500/20 text-yellow-400", solid: "bg-yellow-500/90" },
  Hold: { badge: "bg-red-500/20 text-red-400", solid: "bg-red-500/90" },
};
const DEFAULT_STATUS = { badge: "bg-blue-500/20 text-blue-400", solid: "bg-blue-500/90" };

function launchInfo(launch) {
  const date = new Date(launch.net);
  const abbrev = launch.status?.abbrev || "TBD";
  return {
    name: escapeHTML(launch.name),
    status: escapeHTML(abbrev),
    style: STATUS_STYLES[abbrev] || DEFAULT_STATUS,
    provider: escapeHTML(launch.launch_service_provider?.name || "Unknown"),
    rocket: escapeHTML(launch.rocket?.configuration?.name || "N/A"),
    location: escapeHTML(launch.pad?.location?.name || "Unknown"),
    country: escapeHTML(launch.pad?.location?.country?.name || "Unknown"),
    mission: escapeHTML(
      launch.mission?.description || "Mission details will be available closer to launch date."
    ),
    image: launch.image?.image_url || "",
    thumb: launch.image?.thumbnail_url || launch.image?.image_url || "",
    date,
    time:
      date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) +
      " UTC",
    daysLeft: Math.ceil((date - new Date()) / (1000 * 60 * 60 * 24)),
  };
}

async function loadLaunches() {
  try {
    const data = await getJSON(`${LAUNCHES_URL}?limit=10`);
    launches = data.results || [];

    $("launches-count").textContent = `${launches.length} Launches`;
    $("launches-count-mobile").textContent = launches.length;

    if (launches.length === 0) {
      $("featured-launch").innerHTML = errorBox("No upcoming launches found");
      $("launches-grid").innerHTML = "";
      return;
    }

    renderFeaturedLaunch(launches[0]);
    renderLaunchesGrid(launches.slice(1));
  } catch (error) {
    console.error("Launches error:", error);
    $("featured-launch").innerHTML = errorBox("Failed to load launches data");
    $("launches-grid").innerHTML = "";
  }
}

function renderFeaturedLaunch(launch) {
  const l = launchInfo(launch);
  const longDate = l.date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const countdown =
    l.daysLeft > 0
      ? `<div class="inline-flex items-center gap-3 px-6 py-3 bg-linear-to-r from-blue-500/20 to-purple-500/20 rounded-xl mb-6">
           <i class="fas fa-clock text-2xl text-blue-400"></i>
           <div>
             <p class="text-2xl font-bold text-blue-400">${l.daysLeft}</p>
             <p class="text-xs text-slate-400">Days Until Launch</p>
           </div>
         </div>`
      : "";

  const image = l.image
    ? `<div class="relative h-full min-h-[400px] rounded-2xl overflow-hidden bg-slate-900/50">
         <img src="${escapeHTML(l.image)}" alt="${l.name}" class="w-full h-full object-cover"
              onerror="this.onerror=null; this.src='./images/launch-placeholder.png';" />
         <div class="absolute inset-0 bg-linear-to-t from-slate-900 via-transparent to-transparent"></div>
       </div>`
    : `<div class="flex items-center justify-center h-full min-h-[400px] bg-slate-900/50 rounded-2xl">
         <div class="text-center">
           <i class="fas fa-rocket text-6xl text-slate-700 mb-4"></i>
           <p class="text-slate-500">No image available</p>
         </div>
       </div>`;

  $("featured-launch").innerHTML = `
    <div class="relative bg-slate-800/30 border border-slate-700 rounded-3xl overflow-hidden group hover:border-blue-500/50 transition-all">
      <div class="absolute inset-0 bg-linear-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
      <div class="relative grid grid-cols-1 lg:grid-cols-2 gap-6 p-6 md:p-8">
        <div class="flex flex-col justify-between">
          <div>
            <div class="flex items-center gap-3 mb-4">
              <span class="px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm font-semibold flex items-center gap-2">
                <i class="fas fa-star"></i> Featured Launch
              </span>
              <span class="px-4 py-1.5 ${l.style.badge} rounded-full text-sm font-semibold">${l.status}</span>
            </div>
            <h3 class="text-2xl md:text-3xl font-bold mb-3 leading-tight">${l.name}</h3>
            <div class="flex flex-col xl:flex-row xl:items-center gap-4 mb-6 text-slate-400">
              <div class="flex items-center gap-2"><i class="fas fa-building"></i><span>${l.provider}</span></div>
              <div class="flex items-center gap-2"><i class="fas fa-rocket"></i><span>${l.rocket}</span></div>
            </div>
            ${countdown}
            <div class="grid xl:grid-cols-2 gap-4 mb-6">
              <div class="bg-slate-900/50 rounded-xl p-4">
                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-calendar"></i> Launch Date</p>
                <p class="font-semibold">${longDate}</p>
              </div>
              <div class="bg-slate-900/50 rounded-xl p-4">
                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-clock"></i> Launch Time</p>
                <p class="font-semibold">${l.time}</p>
              </div>
              <div class="bg-slate-900/50 rounded-xl p-4">
                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-map-marker-alt"></i> Location</p>
                <p class="font-semibold text-sm">${l.location}</p>
              </div>
              <div class="bg-slate-900/50 rounded-xl p-4">
                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-globe"></i> Country</p>
                <p class="font-semibold">${l.country}</p>
              </div>
            </div>
            <p class="text-slate-300 leading-relaxed mb-6">${l.mission}</p>
          </div>
          <div class="flex flex-col md:flex-row gap-3">
            <button class="flex-1 px-6 py-3 bg-blue-500 rounded-xl hover:bg-blue-600 transition-colors font-semibold flex items-center justify-center gap-2">
              <i class="fas fa-info-circle"></i> View Full Details
            </button>
            <div class="flex gap-3">
              <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
              <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="fas fa-bell"></i></button>
            </div>
          </div>
        </div>
        <div class="relative">${image}</div>
      </div>
    </div>`;
}

function renderLaunchesGrid(list) {
  $("launches-grid").innerHTML = list
    .map((launch) => {
      const l = launchInfo(launch);
      const shortDate = l.date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const badge = `
        <div class="absolute top-3 right-3">
          <span class="px-3 py-1 ${l.style.solid} text-white backdrop-blur-sm rounded-full text-xs font-semibold">${l.status}</span>
        </div>`;

      const top = l.thumb
        ? `<div class="relative h-48 overflow-hidden bg-slate-900/50">
             <img src="${escapeHTML(l.thumb)}" alt="${l.name}" loading="lazy"
                  class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  onerror="this.onerror=null; this.src='./images/launch-placeholder.png';" />
             ${badge}
           </div>`
        : `<div class="relative h-48 bg-slate-900/50 flex items-center justify-center">
             <i class="fas fa-rocket text-5xl text-slate-700"></i>
             ${badge}
           </div>`;

      return `
        <div class="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all group cursor-pointer">
          ${top}
          <div class="p-5">
            <div class="mb-3">
              <h4 class="font-bold text-lg mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">${l.name}</h4>
              <p class="text-sm text-slate-400 flex items-center gap-2"><i class="fas fa-building text-xs"></i> ${l.provider}</p>
            </div>
            <div class="space-y-2 mb-4">
              <div class="flex items-center gap-2 text-sm"><i class="fas fa-calendar text-slate-500 w-4"></i><span class="text-slate-300">${shortDate}</span></div>
              <div class="flex items-center gap-2 text-sm"><i class="fas fa-clock text-slate-500 w-4"></i><span class="text-slate-300">${l.time}</span></div>
              <div class="flex items-center gap-2 text-sm"><i class="fas fa-rocket text-slate-500 w-4"></i><span class="text-slate-300">${l.rocket}</span></div>
              <div class="flex items-center gap-2 text-sm"><i class="fas fa-map-marker-alt text-slate-500 w-4"></i><span class="text-slate-300 line-clamp-1">${l.location}</span></div>
            </div>
            <div class="flex items-center gap-2 pt-4 border-t border-slate-700">
              <button class="flex-1 px-4 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors text-sm font-semibold">Details</button>
              <button class="px-3 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
            </div>
          </div>
        </div>`;
    })
    .join("");
}

const PLANET_COLORS = {
  mercury: "#eab308",
  venus: "#f97316",
  earth: "#3b82f6",
  mars: "#ef4444",
  jupiter: "#fb923c",
  saturn: "#facc15",
  uranus: "#06b6d4",
  neptune: "#2563eb",
};

const PLANET_DESCRIPTIONS = {
  mercury:
    "Mercury is the smallest planet in the Solar System and the closest to the Sun. Its orbit around the Sun takes 87.97 Earth days, the shortest of all the planets.",
  venus:
    "Venus is the second planet from the Sun, named after the Roman goddess of love and beauty. It is the second-brightest natural object in the night sky after the Moon.",
  earth:
    "Earth is the third planet from the Sun and the only astronomical object known to harbor life. About 29% of Earth's surface is land; the remaining 71% is covered with water.",
  mars:
    'Mars is the fourth planet from the Sun and the second-smallest in the Solar System. It is often called the "Red Planet" because of its reddish appearance.',
  jupiter:
    "Jupiter is the fifth planet from the Sun and the largest in the Solar System. It is a gas giant two-and-a-half times as massive as all the other planets combined.",
  saturn:
    "Saturn is the sixth planet from the Sun and the second-largest in the Solar System. It is a gas giant best known for its extensive ring system.",
  uranus:
    "Uranus is the seventh planet from the Sun. It has the third-largest radius in the Solar System and is unique in that it rotates on its side.",
  neptune:
    "Neptune is the eighth and farthest known planet from the Sun. It is the fourth-largest planet by diameter and the third-most-massive.",
};

const planetKey = (planet) => planet.englishName.toLowerCase();
const planetImage = (planet) => `./images/${planetKey(planet)}.png`;
const toAU = (km) => (km / KM_PER_AU).toFixed(2);
const massInKg = (planet) =>
  planet.mass ? planet.mass.massValue * Math.pow(10, planet.mass.massExponent) : 0;

function planetType(key) {
  if (key === "jupiter" || key === "saturn")
    return { label: "Gas Giant", bg: "#a855f780", color: "#c084fc" };
  if (key === "uranus" || key === "neptune")
    return { label: "Ice Giant", bg: "#3b82f680", color: "#60a5fa" };
  return { label: "Terrestrial", bg: "#f9731680", color: "#fb923c" };
}

async function loadPlanets() {
  try {
    const data = await getJSON(PLANETS_URL);
    planets = data.bodies
      .filter((body) => body.isPlanet)
      .sort((a, b) => a.semimajorAxis - b.semimajorAxis); // sort by distance

    renderPlanetCards();
    renderComparisonTable();

    const earth = planets.find((p) => planetKey(p) === "earth");
    showPlanetDetails(earth || planets[0]);
  } catch (error) {
    console.error("Planets error:", error);
    $("planets-grid").innerHTML = errorBox("Failed to load planets data", "py-8");
  }
}

function renderPlanetCards() {
  $("planets-grid").innerHTML = planets
    .map(
      (planet) => `
      <div class="planet-card bg-slate-800/50 border border-slate-700 rounded-2xl p-4 transition-all cursor-pointer group"
           data-planet-id="${escapeHTML(planet.id)}"
           style="--planet-color: ${PLANET_COLORS[planetKey(planet)] || "#64748b"}80">
        <div class="relative mb-3 h-24 flex items-center justify-center">
          <img class="w-20 h-20 object-contain group-hover:scale-110 transition-transform"
               src="${planetImage(planet)}" alt="${escapeHTML(planet.englishName)}" />
        </div>
        <h4 class="font-semibold text-center text-sm">${escapeHTML(planet.englishName)}</h4>
        <p class="text-xs text-slate-400 text-center">${toAU(planet.semimajorAxis)} AU</p>
      </div>`
    )
    .join("");

  document.querySelectorAll(".planet-card").forEach((card) => {
    card.addEventListener("click", () => {
      const planet = planets.find((p) => p.id === card.dataset.planetId);
      if (planet) showPlanetDetails(planet);
    });
  });
}

function showPlanetDetails(planet) {
  if (!planet) return;
  const key = planetKey(planet);

  // active card
  document.querySelectorAll(".planet-card").forEach((card) => {
    card.classList.toggle("active", card.dataset.planetId === planet.id);
  });

  $("planet-detail-image").src = planetImage(planet);
  $("planet-detail-image").alt = planet.englishName;
  $("planet-detail-name").textContent = planet.englishName;
  $("planet-detail-description").textContent =
    PLANET_DESCRIPTIONS[key] ||
    `${planet.englishName} is a fascinating body in our Solar System.`;

  // main stats
  $("planet-distance").textContent = `${(planet.semimajorAxis / 1e6).toFixed(1)}M km`;
  $("planet-radius").textContent = planet.meanRadius
    ? `${Math.round(planet.meanRadius).toLocaleString()} km`
    : "N/A";
  $("planet-mass").textContent = planet.mass
    ? `${planet.mass.massValue} × 10^${planet.mass.massExponent} kg`
    : "N/A";
  $("planet-density").textContent = planet.density ? `${planet.density.toFixed(2)} g/cm³` : "N/A";
  $("planet-orbital-period").textContent = planet.sideralOrbit
    ? `${planet.sideralOrbit.toFixed(2)} days`
    : "N/A";
  $("planet-rotation").textContent = planet.sideralRotation
    ? `${planet.sideralRotation.toFixed(2)} hours`
    : "N/A";
  $("planet-moons").textContent = planet.moons ? planet.moons.length : 0;
  $("planet-gravity").textContent = planet.gravity ? `${planet.gravity.toFixed(2)} m/s²` : "N/A";

  // discovery info
  $("planet-discoverer").textContent = planet.discoveredBy || "Known since antiquity";
  $("planet-discovery-date").textContent = planet.discoveryDate || "Ancient times";
  $("planet-body-type").textContent = planet.bodyType || "Planet";
  $("planet-volume").textContent = planet.vol
    ? `${planet.vol.volValue} × 10^${planet.vol.volExponent} km³`
    : "N/A";

  // orbital characteristics
  $("planet-perihelion").textContent = planet.perihelion
    ? `${(planet.perihelion / 1e6).toFixed(1)}M km`
    : "N/A";
  $("planet-aphelion").textContent = planet.aphelion
    ? `${(planet.aphelion / 1e6).toFixed(1)}M km`
    : "N/A";
  $("planet-eccentricity").textContent = planet.eccentricity
    ? planet.eccentricity.toFixed(5)
    : "N/A";
  $("planet-inclination").textContent =
    planet.inclination != null ? `${planet.inclination.toFixed(2)}°` : "N/A";
  $("planet-axial-tilt").textContent = planet.axialTilt ? `${planet.axialTilt.toFixed(2)}°` : "N/A";
  // kelvin to celsius
  $("planet-temp").textContent = planet.avgTemp
    ? `${Math.round(planet.avgTemp - 273.15)}°C`
    : "N/A";
  $("planet-escape").textContent = planet.escape
    ? `${(planet.escape / 1000).toFixed(2)} km/s`
    : "N/A";

  // quick facts
  const facts = [];
  if (planet.mass) facts.push(`Mass: ${planet.mass.massValue} × 10^${planet.mass.massExponent} kg`);
  if (planet.gravity) facts.push(`Surface gravity: ${planet.gravity} m/s²`);
  if (planet.density) facts.push(`Density: ${planet.density} g/cm³`);
  if (planet.axialTilt) facts.push(`Axial tilt: ${planet.axialTilt}°`);
  if (planet.discoveredBy) facts.push(`Discovered by: ${planet.discoveredBy}`);
  if (planet.moons) facts.push(`Has ${planet.moons.length} moon(s)`);

  $("planet-facts").innerHTML = facts
    .slice(0, 4)
    .map(
      (fact) => `
      <li class="flex items-start">
        <i class="fas fa-check text-green-400 mt-1 mr-2"></i>
        <span class="text-slate-300">${escapeHTML(fact)}</span>
      </li>`
    )
    .join("");
}

function renderComparisonTable() {
  const earth = planets.find((p) => planetKey(p) === "earth");
  const earthMass = earth ? massInKg(earth) : 1;

  $("planet-comparison-tbody").innerHTML = planets
    .map((planet) => {
      const key = planetKey(planet);
      const type = planetType(key);
      const diameter = Math.round(planet.meanRadius * 2).toLocaleString();
      const relativeMass = (massInKg(planet) / earthMass).toFixed(3);
      const period =
        planet.sideralOrbit > 365
          ? `${(planet.sideralOrbit / 365.25).toFixed(1)} years`
          : `${planet.sideralOrbit.toFixed(0)} days`;
      const rowClass =
        key === "earth"
          ? "hover:bg-slate-800/30 transition-colors bg-blue-500/5"
          : "hover:bg-slate-800/30 transition-colors";
      const cell = "px-4 md:px-6 py-3 md:py-4 text-slate-300 text-sm md:text-base whitespace-nowrap";

      return `
        <tr class="${rowClass}">
          <td class="px-4 md:px-6 py-3 md:py-4 sticky left-0 bg-slate-800 z-10">
            <div class="flex items-center space-x-2 md:space-x-3">
              <div class="w-6 h-6 md:w-8 md:h-8 rounded-full shrink-0" style="background-color: ${PLANET_COLORS[key] || "#64748b"}"></div>
              <span class="font-semibold text-sm md:text-base whitespace-nowrap">${escapeHTML(planet.englishName)}</span>
            </div>
          </td>
          <td class="${cell}">${toAU(planet.semimajorAxis)}</td>
          <td class="${cell}">${diameter}</td>
          <td class="${cell}">${relativeMass}</td>
          <td class="${cell}">${period}</td>
          <td class="${cell}">${planet.moons ? planet.moons.length : 0}</td>
          <td class="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
            <span class="px-2 py-1 rounded text-xs" style="background-color: ${type.bg}; color: ${type.color}">${type.label}</span>
          </td>
        </tr>`;
    })
    .join("");
}

// start
document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  initApodControls();
  loadApod();
  loadLaunches();
  loadPlanets();
});

// fix scroll when page opens with hash
window.addEventListener("load", () => window.scrollTo(0, 0));
