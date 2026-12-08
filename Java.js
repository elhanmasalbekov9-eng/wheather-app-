const P = location.protocol === "https:" ? "https:" : "https:";
const WEATHER_API = P + "//" + "api." + "open-meteo." + "com/v1/forecast";
const GEO_API = P + "//" + "geocoding-api." + "open-meteo." + "com/v1/search";
const REVERSE_API = P + "//" + "nominatim." + "openstreetmap." + "org/reverse";

const defaultCities = [
  { name: "Бишкек", lat: 42.8746, lon: 74.5698, isGeo: false },
  { name: "Malang", lat: -7.9797, lon: 112.6304, isGeo: false },
  { name: "Jakarta", lat: -6.2088, lon: 106.8456, isGeo: false }
];

let favorites = JSON.parse(localStorage.getItem('weather_favs_v2')) || defaultCities;
let currentCity = favorites[0];
let cachedWeatherData = null;

let settings = JSON.parse(localStorage.getItem('weather_settings')) || {
  temp: 'C',
  wind: 'km/h',
  pressure: 'mbar'
};

function formatTemp(celsius) {
  const val = settings.temp === 'F' ? (celsius * 9 / 5) + 32 : celsius;
  return Math.round(val) + "°";
}

function formatWind(kmh) {
  if (settings.wind === 'm/s') return (kmh / 3.6).toFixed(1) + " m/s";
  if (settings.wind === 'mph') return Math.round(kmh * 0.621371) + " mph";
  return Math.round(kmh) + " km/h";
}

function formatPressure(hpa) {
  if (settings.pressure === 'mmHg') return Math.round(hpa * 0.750062) + " mmHg";
  return Math.round(hpa) + " mbar";
}

function getWeatherInfo(code, isNight) {
  if (code === 0) return { text: "Ясно", icon: isNight ? "🌙" : "☀️" };
  if (code === 1 || code === 2) return { text: "Переменная облачность", icon: isNight ? "☁️" : "⛅" };
  if (code === 3) return { text: "Пасмурно", icon: "☁️" };
  if (code >= 45 && code <= 48) return { text: "Туман", icon: "☁️" };
  if (code >= 51 && code <= 67) return { text: "Дождь", icon: "🌧️" };
  if (code >= 71 && code <= 77) return { text: "Снег", icon: "❄️" };
  if (code >= 80 && code <= 82) return { text: "Сильный дождь", icon: "🌦️" };
  if (code >= 95) return { text: "Гроза", icon: "⛈️" };
  return { text: "Облачно", icon: isNight ? "☁️" : "⛅" };
}

function getOutfitAdvice(tempC, windKmh, rainProb, code) {
  const isPrecip = rainProb > 45 || (code >= 51 && code <= 82);
  let advice = "";
  let icon = "👕";

  if (tempC < 0) {
    icon = "🧥";
    advice = "На улице мороз. Наденьте теплый пуховик, шапку, шарф и утепленную обувь.";
    if (isPrecip) {
      advice += " Возможен снег — выберите куртку с капюшоном и непромокаемую обувь.";
      icon = "❄️";
    }
  } else if (tempC < 10) {
    icon = "🧥";
    advice = "Прохладно. Подойдет демисезонная куртка или пальто, свитер и закрытая обувь.";
  } else if (tempC < 18) {
    icon = "🧶";
    advice = "Свежая погода. Лучше надеть худи, кардиган или легкую ветровку.";
  } else if (tempC < 25) {
    icon = "👕";
    advice = "Комфортное тепло. Отлично подойдут футболка, легкие брюки или джинсы.";
  } else {
    icon = "🩳";
    advice = "Жарко! Выбирайте легкую дышащую одежду из хлопка или льна и головной убор.";
  }

  if (tempC >= 0 && isPrecip) {
    advice += " Обязательно возьмите зонт или дождевик!";
    icon = "☂️";
  } else if (windKmh > 25) {
    advice += " Дует сильный ветер — лучше выбрать непродуваемую куртку.";
  }

  return { text: advice, icon: icon };
}

async function fetchWeather(city) {
  currentCity = city;
  document.getElementById('cityName').textContent = city.name;
  renderDots();

  const params = new URLSearchParams({
    latitude: city.lat,
    longitude: city.lon,
    current: 'temperature_2m,relative_humidity_2m,weather_code,surface_pressure,wind_speed_10m',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto'
  });

  try {
    const res = await fetch(WEATHER_API + "?" + params.toString());
    if (!res.ok) throw new Error("HTTP error");
    cachedWeatherData = await res.json();
    renderMainWeather();
  } catch (err) {
    document.getElementById('currentCondition').textContent = "Ошибка загрузки погоды";
    console.error(err);
  }
}

function renderMainWeather() {
  if (!cachedWeatherData) return;
  const data = cachedWeatherData;
  const cur = data.current;

  const now = new Date();
  const nowHour = now.getHours();
  const isNowNight = nowHour >= 18 || nowHour < 6;
  const wInfo = getWeatherInfo(cur.weather_code, isNowNight);

  const dateStr = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'short' });
  const formattedDate = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  document.getElementById('currentDate').textContent = formattedDate;
  document.getElementById('hourlyTitle').textContent = formattedDate;

  document.getElementById('currentIcon').textContent = wInfo.icon;
  document.getElementById('currentTemp').textContent = formatTemp(cur.temperature_2m);
  document.getElementById('currentCondition').textContent = wInfo.text;

  const rainProb = data.hourly.precipitation_probability[nowHour] || 0;

  document.getElementById('windVal').textContent = formatWind(cur.wind_speed_10m);
  document.getElementById('rainProbVal').textContent = rainProb + "%";
  document.getElementById('pressureVal').textContent = formatPressure(cur.surface_pressure);
  document.getElementById('humidityVal').textContent = cur.relative_humidity_2m + "%";

  const outfit = getOutfitAdvice(cur.temperature_2m, cur.wind_speed_10m, rainProb, cur.weather_code);
  document.getElementById('outfitIcon').textContent = outfit.icon;
  document.getElementById('outfitText').textContent = outfit.text;

  const hourlyList = document.getElementById('hourlyList');
  hourlyList.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const idx = nowHour + i;
    if (!data.hourly.time[idx]) break;
    const timeLabel = i === 0 ? 'Сейчас' : data.hourly.time[idx].slice(11, 16);
    const hTemp = formatTemp(data.hourly.temperature_2m[idx]);
    const hRain = data.hourly.precipitation_probability[idx] + "%";

    const itemHour = Number(data.hourly.time[idx].slice(11, 13));
    const isHourNight = itemHour >= 18 || itemHour < 6;
    const hIcon = getWeatherInfo(data.hourly.weather_code[idx], isHourNight).icon;

    const item = document.createElement('div');
    item.className = 'hourly-item' + (i === 0 ? ' now' : '');

    const tDiv = document.createElement('div');
    tDiv.className = 'hourly-time';
    tDiv.textContent = timeLabel;

    const iDiv = document.createElement('div');
    iDiv.className = 'hourly-icon';
    iDiv.textContent = hIcon;

    const tempDiv = document.createElement('div');
    tempDiv.className = 'hourly-temp';
    tempDiv.textContent = hTemp;

    const rDiv = document.createElement('div');
    rDiv.className = 'hourly-rain';
    rDiv.textContent = hRain;

    item.append(tDiv, iDiv, tempDiv, rDiv);
    hourlyList.appendChild(item);
  }

  const dailyList = document.getElementById('dailyList');
  dailyList.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const dDate = new Date(data.daily.time[i]);
    const dayName = i === 0 ? 'Сегодня' : dDate.toLocaleDateString('ru-RU', { weekday: 'short' });
    const dIcon = getWeatherInfo(data.daily.weather_code[i], false).icon;
    const dRain = data.daily.precipitation_probability_max[i] + "%";
    const minT = formatTemp(data.daily.temperature_2m_min[i]);
    const maxT = formatTemp(data.daily.temperature_2m_max[i]);

    const row = document.createElement('div');
    row.className = 'daily-row';

    const dayDiv = document.createElement('div');
    dayDiv.className = 'daily-day';
    dayDiv.textContent = dayName;

    const condDiv = document.createElement('div');
    condDiv.className = 'daily-cond';
    condDiv.textContent = dIcon + " " + dRain;

    const tempsDiv = document.createElement('div');
    tempsDiv.className = 'daily-temps';
    tempsDiv.textContent = minT + "/" + maxT;

    row.append(dayDiv, condDiv, tempsDiv);
    dailyList.appendChild(row);
  }
}

function updateStarButton() {
  const starBtn = document.getElementById('favStarBtn');
  if (!starBtn) return;
  const isFav = favorites.some(function(c) { return c.name === currentCity.name; });
  starBtn.textContent = isFav ? '★' : '☆';
  starBtn.classList.toggle('inactive', !isFav);
}

document.getElementById('favStarBtn').onclick = function() {
  const idx = favorites.findIndex(function(c) { return c.name === currentCity.name; });
  if (idx > -1) {
    if (favorites.length > 1) {
      favorites.splice(idx, 1);
    } else {
      alert("Нельзя удалить последний город из избранного");
      return;
    }
  } else {
    favorites.push(currentCity);
  }
  localStorage.setItem('weather_favs_v2', JSON.stringify(favorites));
  renderDots();
};

function renderDots() {
  updateStarButton();
  const dotsContainer = document.getElementById('cityDots');
  dotsContainer.innerHTML = '';
  favorites.forEach(function(city) {
    const dot = document.createElement('div');
    dot.className = 'dot' + (city.name === currentCity.name ? ' active' : '');
    dot.onclick = function() { fetchWeather(city); };
    dotsContainer.appendChild(dot);
  });
}

async function renderSavedLocations() {
  const container = document.getElementById('savedLocationsList');
  container.innerHTML = '<div style="text-align:center;opacity:0.8;">Загрузка городов...</div>';

  const cards = await Promise.all(favorites.map(async function(city, index) {
    try {
      const params = new URLSearchParams({
        latitude: city.lat,
        longitude: city.lon,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min',
        timezone: 'auto',
        forecast_days: 1
      });
      const res = await fetch(WEATHER_API + "?" + params.toString());
      const data = await res.json();
      const minT = formatTemp(data.daily.temperature_2m_min[0]);
      const maxT = formatTemp(data.daily.temperature_2m_max[0]);
      const wInfo = getWeatherInfo(data.daily.weather_code[0], false);

      const card = document.createElement('div');
      card.className = 'loc-card';

      const left = document.createElement('div');
      left.className = 'loc-card-left';

      const title = document.createElement('div');
      title.className = 'loc-card-title';
      title.textContent = city.name + (city.isGeo ? ' 📍' : '');

      const temps = document.createElement('div');
      temps.className = 'loc-card-temps';
      temps.textContent = minT + "/" + maxT;

      left.append(title, temps);

      const right = document.createElement('div');
      right.className = 'loc-card-right';

      const weatherBox = document.createElement('div');
      weatherBox.className = 'loc-card-weather';

      const iconDiv = document.createElement('div');
      iconDiv.className = 'loc-card-icon';
      iconDiv.textContent = wInfo.icon;

      const descDiv = document.createElement('div');
      descDiv.className = 'loc-card-desc';
      descDiv.textContent = wInfo.text;

      weatherBox.append(iconDiv, descDiv);
      right.appendChild(weatherBox);

      if (favorites.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.className = 'loc-delete-btn';
        delBtn.textContent = '✕';
        delBtn.onclick = function(e) {
          e.stopPropagation();
          favorites.splice(index, 1);
          localStorage.setItem('weather_favs_v2', JSON.stringify(favorites));
          if (!favorites.some(function(c) { return c.name === currentCity.name; })) {
            currentCity = favorites[0];
            fetchWeather(currentCity);
          }
          renderSavedLocations();
        };
        right.appendChild(delBtn);
      }

      card.append(left, right);
      card.onclick = function() {
        fetchWeather(city);
        switchScreen('homeScreen');
      };
      return card;
    } catch (e) {
      return null;
    }
  }));

  container.innerHTML = '';
  cards.forEach(function(c) {
    if (c) container.appendChild(c);
  });
}

let searchTimeout = null;
const searchInput = document.getElementById('citySearchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const searchResultsList = document.getElementById('searchResultsList');

searchInput.addEventListener('input', function() {
  const query = searchInput.value.trim();
  clearSearchBtn.style.display = query ? 'block' : 'none';
  clearTimeout(searchTimeout);

  if (!query) {
    searchResultsList.innerHTML = '';
    return;
  }

  searchTimeout = setTimeout(async function() {
    try {
      const params = new URLSearchParams({
        name: query,
        count: 4,
        language: 'ru'
      });
      const res = await fetch(GEO_API + "?" + params.toString());
      const data = await res.json();
      searchResultsList.innerHTML = '';

      if (!data.results) return;

      data.results.forEach(function(item) {
        const div = document.createElement('div');
        div.className = 'loc-card';
        div.style.background = '#eef6ff';

        const left = document.createElement('div');
        left.className = 'loc-card-left';

        const title = document.createElement('div');
        title.className = 'loc-card-title';
        title.textContent = "+ " + item.name;

        const sub = document.createElement('div');
        sub.className = 'loc-card-temps';
        sub.textContent = (item.country || '') + (item.admin1 ? ' • ' + item.admin1 : '');

        left.append(title, sub);

        const addLabel = document.createElement('div');
        addLabel.style.fontWeight = '600';
        addLabel.style.color = '#3879d9';
        addLabel.textContent = 'Добавить';

        div.append(left, addLabel);
        div.onclick = function() {
          const newCity = { name: item.name, lat: item.latitude, lon: item.longitude, isGeo: false };
          if (!favorites.some(function(c) { return c.name === newCity.name; })) {
            favorites.push(newCity);
            localStorage.setItem('weather_favs_v2', JSON.stringify(favorites));
          }
          searchInput.value = '';
          searchResultsList.innerHTML = '';
          clearSearchBtn.style.display = 'none';
          fetchWeather(newCity);
          switchScreen('homeScreen');
        };
        searchResultsList.appendChild(div);
      });
    } catch (e) {
      console.error("Ошибка поиска:", e);
    }
  }, 400);
});

clearSearchBtn.onclick = function() {
  searchInput.value = '';
  searchResultsList.innerHTML = '';
  clearSearchBtn.style.display = 'none';
};

document.getElementById('geoBtn').onclick = function() {
  if (!navigator.geolocation) {
    alert("Ваш браузер не поддерживает геолокацию");
    return;
  }
  document.getElementById('cityName').textContent = "Поиск...";
  navigator.geolocation.getCurrentPosition(async function(pos) {
    const latitude = pos.coords.latitude;
    const longitude = pos.coords.longitude;
    let cityName = "Мое местоположение";
    try {
      const params = new URLSearchParams({
        format: 'json',
        lat: latitude,
        lon: longitude,
        'accept-language': 'ru'
      });
      const geoRes = await fetch(REVERSE_API + "?" + params.toString());
      const geoData = await geoRes.json();
      cityName = geoData.address.city || geoData.address.town || geoData.address.village || cityName;
    } catch (e) {}

    const geoCity = { name: cityName, lat: latitude, lon: longitude, isGeo: true };
    favorites = favorites.filter(function(c) { return !c.isGeo; });
    favorites.unshift(geoCity);
    localStorage.setItem('weather_favs_v2', JSON.stringify(favorites));
    fetchWeather(geoCity);
  }, function() {
    alert("Доступ к геолокации запрещен");
    fetchWeather(currentCity);
  });
};

function updateSettingsUI() {
  document.getElementById('tempUnitLabel').textContent = "°" + settings.temp;
  document.getElementById('windUnitLabel').textContent = settings.wind;
  document.getElementById('pressureUnitLabel').textContent = settings.pressure;
  localStorage.setItem('weather_settings', JSON.stringify(settings));
  renderMainWeather();
}

document.getElementById('toggleTempUnit').onclick = function() {
  settings.temp = settings.temp === 'C' ? 'F' : 'C';
  updateSettingsUI();
};

document.getElementById('toggleWindUnit').onclick = function() {
  const order = ['km/h', 'm/s', 'mph'];
  settings.wind = order[(order.indexOf(settings.wind) + 1) % order.length];
  updateSettingsUI();
};

document.getElementById('togglePressureUnit').onclick = function() {
  const order = ['mbar', 'mmHg'];
  settings.pressure = order[(order.indexOf(settings.pressure) + 1) % order.length];
  updateSettingsUI();
};

document.getElementById('aboutBtn').onclick = function() {
  const box = document.getElementById('infoBox');
  box.style.display = 'block';
  box.textContent = "Weather App v1.0 — прогноз погоды в реальном времени на базе Open-Meteo API с умным подбором одежды.";
};

document.getElementById('privacyBtn').onclick = function() {
  const box = document.getElementById('infoBox');
  box.style.display = 'block';
  box.textContent = "Ваши избранные города и настройки хранятся локально в браузере. Координаты используются исключительно для получения прогноза погоды.";
};

function switchScreen(screenId) {
  document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
  document.getElementById(screenId).classList.add('active');
}

document.getElementById('openLocationsBtn').onclick = function() {
  switchScreen('locationsScreen');
  renderSavedLocations();
};

document.getElementById('backFromLocations').onclick = function() { switchScreen('homeScreen'); };

document.getElementById('openSettingsBtn').onclick = function() {
  document.getElementById('infoBox').style.display = 'none';
  switchScreen('settingsScreen');
};

document.getElementById('backFromSettings').onclick = function() { switchScreen('homeScreen'); };

document.getElementById('toggle7Days').onclick = function() {
  const app = document.getElementById('app');
  app.classList.toggle('expanded');
  document.getElementById('drawerArrow').textContent = app.classList.contains('expanded') ? '⌃' : '⌄';
};

updateSettingsUI();
fetchWeather(currentCity);

(function setWeatherFavicon() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⛅', 32, 36);

  let link = document.querySelector("link[rel*='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = canvas.toDataURL('image/png');
})();
