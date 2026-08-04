// Weather API Configuration
const API_KEY = '7b4a9c5f4c5a5f4a9b4a5f4c'; // Open-Meteo doesn't require key
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';

let currentFilter = 'all';

// Инициализация
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('cityInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchWeather();
        }
    });

    // Загрузить погоду по умолчанию (Москва)
    loadWeatherByCity('Москва');
});

// Поиск города
async function searchWeather() {
    const cityInput = document.getElementById('cityInput');
    const city = cityInput.value.trim();

    if (city === '') {
        showError('Пожалуйста, введи название города!');
        return;
    }

    await loadWeatherByCity(city);
    cityInput.value = '';
}

// Загрузить погоду по названию города
async function loadWeatherByCity(cityName) {
    try {
        showLoading(true);
        hideError();

        // Получить координаты города
        const geoResponse = await fetch(
            `${GEOCODING_API_URL}?name=${encodeURIComponent(cityName)}&count=1&language=ru&format=json`
        );

        if (!geoResponse.ok) throw new Error('Ошибка сети');

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            showError(`❌ Город "${cityName}" не найден`);
            showLoading(false);
            return;
        }

        const city = geoData.results[0];
        const { latitude, longitude, name, admin1, country } = city;

        // Получить данные о погоде
        const weatherResponse = await fetch(
            `${WEATHER_API_URL}?latitude=${latitude}&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl,visibility` +
            `&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
            `&timezone=auto&forecast_days=5&language=ru`
        );

        if (!weatherResponse.ok) throw new Error('Ошибка при получении данных о погоде');

        const weatherData = await weatherResponse.json();

        // Отобразить данные
        displayWeather(weatherData, name, admin1, country);
        showLoading(false);

    } catch (error) {
        console.error('Ошибка:', error);
        showError('❌ Ошибка при загрузке данных. Попробуй ещё раз.');
        showLoading(false);
    }
}

// Отобразить текущую погоду
function displayWeather(data, cityName, admin1, country) {
    const current = data.current;
    const timezone = data.timezone;

    // Получить иконку погоды
    const weatherIcon = getWeatherIcon(current.weather_code);
    const weatherDesc = getWeatherDescription(current.weather_code);

    // Отобразить основную информацию
    document.getElementById('cityName').textContent = 
        `${cityName}${admin1 ? ', ' + admin1 : ''}${country ? ', ' + country : ''}`;
    
    const now = new Date(current.time);
    document.getElementById('weatherDate').textContent = 
        now.toLocaleDateString('ru-RU', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

    document.getElementById('weatherIcon').src = weatherIcon;
    document.getElementById('temperature').textContent = `${Math.round(current.temperature_2m)}°C`;
    document.getElementById('weatherDescription').textContent = weatherDesc;
    document.getElementById('feelsLike').textContent = `${Math.round(current.apparent_temperature)}°C`;
    document.getElementById('humidity').textContent = `${current.relative_humidity_2m}%`;
    document.getElementById('pressure').textContent = `${Math.round(current.pressure_msl)} мб`;
    document.getElementById('windSpeed').textContent = `${current.wind_speed_10m.toFixed(1)} м/с`;
    document.getElementById('visibility').textContent = `${(current.visibility / 1000).toFixed(1)} км`;
    document.getElementById('uvIndex').textContent = '--';

    // Отобразить прогноз на 5 дней
    displayForecast(data.daily);

    // Отобразить почасовой прогноз
    displayHourlyForecast(data.hourly, new Date(current.time));

    // Показать содержимое и скрыть приветствие
    document.getElementById('weatherContent').style.display = 'block';
    document.getElementById('welcomeMessage').style.display = 'none';
}

// Отобразить прогноз на 5 дней
function displayForecast(daily) {
    const forecastGrid = document.getElementById('forecastGrid');
    forecastGrid.innerHTML = '';

    for (let i = 0; i < daily.time.length && i < 5; i++) {
        const date = new Date(daily.time[i]);
        const icon = getWeatherIcon(daily.weather_code[i]);
        const desc = getWeatherDescription(daily.weather_code[i]);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const windSpeed = daily.wind_speed_10m_max[i].toFixed(1);

        const forecastCard = document.createElement('div');
        forecastCard.className = 'forecast-card';
        forecastCard.innerHTML = `
            <div class="forecast-date">${date.toLocaleDateString('ru-RU', { weekday: 'short', month: 'numeric', day: 'numeric' })}</div>
            <img src="${icon}" alt="${desc}" class="forecast-icon">
            <div class="forecast-temp">${maxTemp}° / ${minTemp}°</div>
            <div class="forecast-desc">${desc}</div>
            <div class="forecast-wind">💨 ${windSpeed} м/с</div>
        `;
        forecastGrid.appendChild(forecastCard);
    }
}

// Отобразить почасовой прогноз
function displayHourlyForecast(hourly, currentTime) {
    const hourlyGrid = document.getElementById('hourlyGrid');
    hourlyGrid.innerHTML = '';

    const currentHourIndex = hourly.time.findIndex(time => 
        new Date(time).getHours() === currentTime.getHours()
    );

    // Показать следующие 12 часов
    for (let i = 0; i < 12; i++) {
        const index = currentHourIndex + i;
        if (index >= hourly.time.length) break;

        const time = new Date(hourly.time[index]);
        const icon = getWeatherIcon(hourly.weather_code[index]);
        const desc = getWeatherDescription(hourly.weather_code[index]);
        const temp = Math.round(hourly.temperature_2m[index]);
        const windSpeed = hourly.wind_speed_10m[index].toFixed(1);
        const precipProb = hourly.precipitation_probability[index] || 0;

        const hourlyCard = document.createElement('div');
        hourlyCard.className = 'hourly-card';
        hourlyCard.innerHTML = `
            <div class="hourly-time">${time.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
            <img src="${icon}" alt="${desc}" class="hourly-icon">
            <div class="hourly-temp">${temp}°</div>
            <div class="hourly-desc">${desc}</div>
            <div class="hourly-wind">💨 ${windSpeed} м/с</div>
            ${precipProb > 0 ? `<div class="hourly-wind">🌧️ ${precipProb}%</div>` : ''}
        `;
        hourlyGrid.appendChild(hourlyCard);
    }
}

// Получить иконку погоды на основе кода
function getWeatherIcon(code) {
    // Используем открытые иконки погоды
    const iconMap = {
        0: '☀️', // Clear
        1: '🌤️', // Mainly clear
        2: '⛅', // Partly cloudy
        3: '☁️', // Overcast
        45: '🌫️', // Fog
        48: '🌫️', // Depositing rime fog
        51: '🌦️', // Light drizzle
        53: '🌧️', // Moderate drizzle
        55: '🌧️', // Dense drizzle
        61: '🌧️', // Slight rain
        63: '🌧️', // Moderate rain
        65: '⛈️', // Heavy rain
        71: '🌨️', // Slight snow
        73: '🌨️', // Moderate snow
        75: '🌨️', // Heavy snow
        77: '🌨️', // Snow grains
        80: '🌧️', // Slight rain showers
        81: '🌧️', // Moderate rain showers
        82: '⛈️', // Violent rain showers
        85: '🌨️', // Slight snow showers
        86: '🌨️', // Heavy snow showers
        95: '⛈️', // Thunderstorm
        96: '⛈️', // Thunderstorm with slight hail
        99: '⛈️'  // Thunderstorm with heavy hail
    };

    const emoji = iconMap[code] || '🌡️';
    
    // Возвращаем SVG с эмодзи
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext x='50' y='70' font-size='80' text-anchor='middle'%3E${encodeURIComponent(emoji)}%3C/text%3E%3C/svg%3E`;
}

// Получить описание погоды
function getWeatherDescription(code) {
    const descriptions = {
        0: 'Ясно',
        1: 'Преимущественно ясно',
        2: 'Частично облачно',
        3: 'Облачно',
        45: 'Туман',
        48: 'Туман с изморозью',
        51: 'Лёгкая морось',
        53: 'Умеренная морось',
        55: 'Сильная морось',
        61: 'Лёгкий дождь',
        63: 'Умеренный дождь',
        65: 'Сильный дождь',
        71: 'Лёгкий снег',
        73: 'Умеренный снег',
        75: 'Сильный снег',
        77: 'Снежные зёрна',
        80: 'Слабые ливни',
        81: 'Умеренные ливни',
        82: 'Сильные ливни',
        85: 'Слабый снегопад',
        86: 'Сильный снегопад',
        95: 'Гроза',
        96: 'Гроза с град',
        99: 'Гроза с сильным градом'
    };

    return descriptions[code] || 'Неизвестно';
}

// Показать загрузку
function showLoading(show) {
    document.getElementById('loadingSpinner').style.display = show ? 'block' : 'none';
}

// Показать ошибку
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    document.getElementById('weatherContent').style.display = 'none';
    document.getElementById('welcomeMessage').style.display = 'block';
}

// Скрыть ошибку
function hideError() {
    document.getElementById('errorMessage').style.display = 'none';
}
