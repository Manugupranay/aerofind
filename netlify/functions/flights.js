// Netlify Function — Amadeus flight search proxy
// This runs on Netlify's servers, so no CORS issues

const AMADEUS_KEY    = process.env.AMADEUS_API_KEY    || 'zSWADut4iZfoj3Zb8e2gXE9nuZJmishv';
const AMADEUS_SECRET = process.env.AMADEUS_API_SECRET || 'V2GUadF6pvcG6R4j';

// Get Amadeus access token
async function getToken() {
  const res = await fetch('https://test.api.amadeus.com/v1/security/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=client_credentials&client_id=${AMADEUS_KEY}&client_secret=${AMADEUS_SECRET}`
  });
  const data = await res.json();
  if (!data.access_token) throw new Error('Failed to get Amadeus token: ' + JSON.stringify(data));
  return data.access_token;
}

// Airport name → IATA code map (common routes)
const IATA = {
  'chicago': 'ORD', 'new york': 'JFK', 'los angeles': 'LAX', 'london': 'LHR',
  'dubai': 'DXB', 'new delhi': 'DEL', 'delhi': 'DEL', 'mumbai': 'BOM',
  'paris': 'CDG', 'tokyo': 'NRT', 'singapore': 'SIN', 'sydney': 'SYD',
  'toronto': 'YYZ', 'frankfurt': 'FRA', 'amsterdam': 'AMS', 'doha': 'DOH',
  'hong kong': 'HKG', 'bangkok': 'BKK', 'miami': 'MIA', 'boston': 'BOS',
  'seattle': 'SEA', 'dallas': 'DFW', 'houston': 'IAH', 'atlanta': 'ATL',
  'san francisco': 'SFO', 'denver': 'DEN', 'washington': 'IAD', 'beijing': 'PEK',
  'shanghai': 'PVG', 'seoul': 'ICN', 'istanbul': 'IST', 'madrid': 'MAD',
  'barcelona': 'BCN', 'rome': 'FCO', 'milan': 'MXP', 'zurich': 'ZRH',
};

function resolveIATA(input) {
  if (!input) return null;
  const clean = input.trim();
  // Already a 3-letter IATA code
  if (/^[A-Z]{3}$/.test(clean)) return clean;
  // Check map
  const lower = clean.toLowerCase();
  for (const [city, code] of Object.entries(IATA)) {
    if (lower.includes(city)) return code;
  }
  // Extract 3-letter code if present in string like "Chicago, ORD"
  const match = clean.match(/\b([A-Z]{3})\b/);
  if (match) return match[1];
  // Return first 3 letters uppercased as fallback
  return clean.slice(0, 3).toUpperCase();
}

// Airline code → name (comprehensive list)
const AIRLINES = {
  'AI': 'Air India', 'UA': 'United Airlines', 'AA': 'American Airlines',
  'DL': 'Delta Air Lines', 'EK': 'Emirates', 'QR': 'Qatar Airways',
  'LH': 'Lufthansa', 'BA': 'British Airways', 'AF': 'Air France',
  'KL': 'KLM', 'SQ': 'Singapore Airlines', 'CX': 'Cathay Pacific',
  'TK': 'Turkish Airlines', 'EY': 'Etihad Airways', 'NH': 'ANA',
  'JL': 'Japan Airlines', 'AC': 'Air Canada', 'VS': 'Virgin Atlantic',
  'IB': 'Iberia', 'AZ': 'ITA Airways', 'SK': 'SAS', 'LX': 'Swiss',
  'OS': 'Austrian Airlines', 'SN': 'Brussels Airlines', 'TP': 'TAP Portugal',
  'WN': 'Southwest', 'B6': 'JetBlue', 'AS': 'Alaska Airlines',
  'F9': 'Frontier', 'NK': 'Spirit', '6E': 'IndiGo', 'SG': 'SpiceJet',
  'MS': 'EgyptAir', 'ET': 'Ethiopian Airlines', 'KE': 'Korean Air',
  'OZ': 'Asiana Airlines', 'MH': 'Malaysia Airlines', 'GA': 'Garuda Indonesia',
  'PR': 'Philippine Airlines', 'VN': 'Vietnam Airlines', 'TG': 'Thai Airways',
  'UL': 'SriLankan Airlines', 'PK': 'Pakistan International', 'FZ': 'flydubai',
  'G9': 'Air Arabia', 'WY': 'Oman Air', 'GF': 'Gulf Air', 'ME': 'Middle East Airlines',
  'RJ': 'Royal Jordanian', 'AT': 'Royal Air Maroc', 'SA': 'South African Airways',
  'KQ': 'Kenya Airways', 'AH': 'Air Algerie', 'MK': 'Air Mauritius',
  'UX': 'Air Europa', 'VY': 'Vueling', 'FR': 'Ryanair', 'U2': 'easyJet',
  'W6': 'Wizz Air', 'PC': 'Pegasus Airlines', 'HV': 'Transavia',
  'TO': 'Transavia France', 'BT': 'airBaltic', 'LO': 'LOT Polish Airlines',
  'OK': 'Czech Airlines', 'RO': 'TAROM', 'FB': 'Bulgaria Air',
  'JP': 'Adria Airways', 'YM': 'Montenegro Airlines', 'JU': 'Air Serbia',
  'OU': 'Croatia Airlines', 'A3': 'Aegean Airlines', 'OA': 'Olympic Air',
  'AY': 'Finnair', 'DY': 'Norwegian', 'SK': 'Scandinavian Airlines',
  'WF': 'Widerøe', 'TF': 'Braathens Regional', 'KF': 'Air Belgium',
  'SU': 'Aeroflot', 'S7': 'Siberia Airlines', 'U6': 'Ural Airlines',
  'UT': 'UTair', 'PS': 'Ukraine International', 'QU': 'Utair Ukraine',
  'CA': 'Air China', 'MU': 'China Eastern', 'CZ': 'China Southern',
  'HU': 'Hainan Airlines', 'ZH': 'Shenzhen Airlines', 'SC': 'Shandong Airlines',
  'FM': 'Shanghai Airlines', '9C': 'Spring Airlines', 'GS': 'Tianjin Airlines',
  'CI': 'China Airlines', 'BR': 'EVA Air', 'IT': 'Tigerair Taiwan',
  'NH': 'All Nippon Airways', 'JL': 'Japan Airlines', 'MM': 'Peach Aviation',
  'GK': 'Jetstar Japan', 'BC': 'Skymark Airlines', 'OZ': 'Asiana Airlines',
  '7C': 'Jeju Air', 'BX': 'Air Busan', 'TW': 'T'way Air',
  'LJ': 'Jin Air', 'ZE': 'Eastar Jet', 'RS': 'Air Seoul',
  'IX': 'Air India Express', 'I5': 'AIX Connect', 'SG': 'SpiceJet',
  'UK': 'Vistara', 'G8': 'Go First', 'QP': 'Akasa Air',
  'IG': 'Meridiana', 'NO': 'Neos', 'XK': 'Air Corsica',
  'AM': 'Aeromexico', 'MX': 'Mexicana', 'Y4': 'Volaris',
  'VB': 'VivaAerobus', '4O': 'Interjet', 'LA': 'LATAM Airlines',
  'JJ': 'LATAM Brasil', 'LP': 'LATAM Peru', 'XL': 'LATAM Ecuador',
  'PZ': 'LATAM Paraguay', 'G3': 'Gol Airlines', 'AD': 'Azul Airlines',
  '2Z': 'Passaredo', 'AR': 'Aerolíneas Argentinas', 'AV': 'Avianca',
  'CM': 'Copa Airlines', 'BF': 'French Bee', 'SS': 'Corsair',
  'TX': 'Air Caraïbes', 'WS': 'WestJet', 'PD': 'Porter Airlines',
  'F8': 'Flair Airlines', 'ZG': 'ZIP', 'TS': 'Air Transat',
};

const AIRLINE_COLORS = {
  'AI': '#c53030', 'UA': '#1a56db', 'AA': '#1d4ed8', 'DL': '#7c1d1d',
  'EK': '#c05621', 'QR': '#553c9a', 'LH': '#1a365d', 'BA': '#1e3a8a',
  'AF': '#1d4ed8', 'KL': '#1e40af', 'SQ': '#92400e', 'CX': '#065f46',
  'TK': '#dc2626', 'EY': '#b45309', 'NH': '#1e3a8a', 'JL': '#dc2626',
  'AC': '#dc2626', 'VS': '#dc2626', 'WN': '#b45309', 'B6': '#1d4ed8',
};

function formatDuration(iso) {
  // PT16H30M → 16h 30m
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return iso;
  const h = match[1] || '0', m = match[2] || '00';
  return `${h}h ${m.padStart(2,'0')}m`;
}

function formatTime(iso) {
  // 2024-03-15T14:05:00 → 14:05
  return iso.slice(11, 16);
}

function calcDayDiff(dep, arr) {
  const d1 = new Date(dep.slice(0,10));
  const d2 = new Date(arr.slice(0,10));
  const diff = Math.round((d2 - d1) / 86400000);
  return diff > 0 ? `+${diff}` : '';
}

function calcAIScore(offer, cheapestPrice, fastestDuration) {
  const price    = parseFloat(offer.price.total);
  const duration = offer.itineraries[0].duration;
  const stops    = offer.itineraries[0].segments.length - 1;

  // Parse duration to minutes
  const durMatch = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  const durMins  = (parseInt(durMatch?.[1]||0)*60) + parseInt(durMatch?.[2]||0);

  // Score components (all 0-100)
  const priceScore    = Math.max(0, 100 - ((price - cheapestPrice) / cheapestPrice) * 60);
  const durationScore = Math.max(0, 100 - ((durMins - fastestDuration) / fastestDuration) * 40);
  const stopScore     = stops === 0 ? 100 : stops === 1 ? 65 : 30;

  return Math.round(priceScore * 0.45 + durationScore * 0.35 + stopScore * 0.20);
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    const { origin, destination, date, adults, cabinClass } = JSON.parse(event.body || '{}');

    const originCode = resolveIATA(origin);
    const destCode   = resolveIATA(destination);

    if (!originCode || !destCode || !date) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    // Map cabin class
    const cabinMap = {
      'Economy': 'ECONOMY', 'Premium Economy': 'PREMIUM_ECONOMY',
      'Business Class': 'BUSINESS', 'First Class': 'FIRST'
    };
    const travelClass = cabinMap[cabinClass] || 'ECONOMY';

    // Get token
    const token = await getToken();

    // Search flights
    const params = new URLSearchParams({
      originLocationCode:      originCode,
      destinationLocationCode: destCode,
      departureDate:           date,
      adults:                  adults || 1,
      travelClass,
      max:                     10,
      currencyCode:            'USD',
    });

    const searchRes = await fetch(
      `https://test.api.amadeus.com/v2/shopping/flight-offers?${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const searchData = await searchRes.json();

    if (searchData.errors) {
      return {
        statusCode: 400, headers,
        body: JSON.stringify({ error: searchData.errors[0]?.detail || 'Amadeus API error' })
      };
    }

    const offers = searchData.data || [];
    if (offers.length === 0) {
      return { statusCode: 200, headers, body: JSON.stringify({ flights: [], message: 'No flights found for this route/date.' }) };
    }

    // Find cheapest price and fastest duration for scoring
    const prices   = offers.map(o => parseFloat(o.price.total));
    const cheapest = Math.min(...prices);

    const durations = offers.map(o => {
      const m = o.itineraries[0].duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
      return (parseInt(m?.[1]||0)*60) + parseInt(m?.[2]||0);
    });
    const fastest = Math.min(...durations);

    // Build flight objects
    const flights = offers.slice(0, 6).map((offer, i) => {
      const itin     = offer.itineraries[0];
      const segments = itin.segments;
      const first    = segments[0];
      const last     = segments[segments.length - 1];
      const stops    = segments.length - 1;
      const stopCity = stops > 0 ? (segments[0].arrival.iataCode) : '';
      const carrierCode = first.carrierCode;
      // Also check dictionaries from Amadeus response for carrier names
      const dictCarriers = searchData.dictionaries?.carriers || {};
      const price    = Math.round(parseFloat(offer.price.total));
      const dayDiff  = calcDayDiff(first.departure.at, last.arrival.at);

      return {
        airline:    AIRLINES[carrierCode] || dictCarriers[carrierCode] || carrierCode,
        code:       carrierCode,
        flightNum:  `${carrierCode}${first.number}`,
        dep:        formatTime(first.departure.at),
        arr:        formatTime(last.arrival.at) + dayDiff,
        dur:        formatDuration(itin.duration),
        stops,
        stop:       stopCity,
        price,
        color:      AIRLINE_COLORS[carrierCode] || '#1d4ed8',
        score:      calcAIScore(offer, cheapest, fastest),
        tags:       [
          stops === 0 ? 'Non-stop' : `Via ${stopCity}`,
          i === 0 ? 'Best value' : '',
          price === cheapest ? 'Cheapest' : '',
          travelClass === 'BUSINESS' ? 'Business class' : '',
        ].filter(Boolean),
        best:       false,
        cheap:      price === cheapest,
      };
    });

    // Mark best (highest AI score)
    const bestIdx = flights.reduce((bi, f, i) => f.score > flights[bi].score ? i : bi, 0);
    flights[bestIdx].best = true;

    // Sort by score descending
    flights.sort((a, b) => b.score - a.score);

    return {
      statusCode: 200, headers,
      body: JSON.stringify({
        flights,
        meta: {
          origin: originCode, destination: destCode,
          date, count: flights.length,
        }
      })
    };

  } catch (err) {
    console.error('Function error:', err);
    return {
      statusCode: 500, headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
