const readline = require('readline')

// Create interface for user input
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
})

// API Base URLs
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search'
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast'


async function fetchWithTimeout(url, timeout = 10000) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    try {
        const response = await fetch(url, { signal: controller.signal })
        clearTimeout(timeoutId)
        return response
    } catch (error) {
        clearTimeout(timeoutId)
        throw error
    }
}


async function getCoordinates(countryName) {
    try {
        const url = `${GEOCODING_API}?name=${encodeURIComponent(countryName)}&count=1&language=en&format=json`
        const response = await fetchWithTimeout(url)

        if (!response.ok) {
            throw new Error(`Geocoding API error: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()

        if (!data.results || data.results.length === 0) {
            throw new Error(`Country/City "${countryName}" not found. Please check the spelling and try again.`)
        }

        const result = data.results[0]
        return {
            name: result.name,
            country: result.country,
            latitude: result.latitude,
            longitude: result.longitude,
            timezone: result.timezone
        }

    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('Request timed out. Please check your internet connection.')
        }
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            throw new Error('Network error: Unable to connect to the server. Please check your internet connection.')
        }
        throw error
    }
}

async function getWeather(latitude, longitude) {
    try {
        const url = `${WEATHER_API}?latitude=${latitude}&longitude=${longitude}&current_weather=true`
        const response = await fetchWithTimeout(url)

        if (!response.ok) {
            throw new Error(`Weather API error: ${response.status} ${response.statusText}`)
        }

        const data = await response.json()
        return data.current_weather

    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('Request timed out while fetching weather data.')
        }
        if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            throw new Error('Network error: Unable to connect to weather server.')
        }
        throw error
    }
}


function displayResults(locationData, weatherData) {
    console.log('           WEATHER REPORT')
    console.log(`\n`)
    console.log(`Location:    ${locationData.name}, ${locationData.country}`)
    console.log(`Latitude:    ${locationData.latitude.toFixed(4)}`)
    console.log(`Longitude:   ${locationData.longitude.toFixed(4)}`)
    console.log(`Temperature: ${weatherData.temperature} C`)
    console.log(`Wind Speed:  ${weatherData.windspeed} km/h`)
    console.log(`Wind Dir:    ${weatherData.winddirection} degrees`)
    console.log(`Timezone:    ${locationData.timezone}`)
    console.log('\n')
}

/**
 * Main application flow
 */
async function main() {

    console.log('      Global Weather Application')

    rl.question('Enter country or city name: ', async (input) => {
        const countryName = input.trim()

        if (!countryName) {
            console.error('Error: Please enter a valid country or city name.')
            rl.close()
            process.exit(1)
        }

        try {
           
            console.log(`\nSearching for "${countryName}"...`)
            const locationData = await getCoordinates(countryName)

            console.log('Fetching weather data...')
            const weatherData = await getWeather(locationData.latitude, locationData.longitude)

            
            displayResults(locationData, weatherData)

        } catch (error) {
            console.error(`\nError: ${error.message}`)
            
            // Additional helpful messages
            if (error.message.includes('not found')) {
                console.log('Tip: Try using the English name (e.g., "Cairo" instead of "Al-Qahira")')
            }
            if (error.message.includes('internet') || error.message.includes('Network')) {
                console.log('Tip: Check your Wi-Fi/Ethernet connection and try again.')
            }
            
            process.exitCode = 1

        } finally {
            rl.close()
        }
    })
}


process.on('unhandledRejection', (error) => {
    console.error('Unexpected error:', error.message)
    process.exit(1)
})


main()