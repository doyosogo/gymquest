const API_URL = 'https://exercisedb.p.rapidapi.com'

const API_KEY = import.meta.env.VITE_RAPIDAPI_KEY

export async function searchExercises(searchTerm) {
  const response = await fetch(`${API_URL}/exercises/name/${searchTerm}`, {
    method: 'GET',
    headers: {
      'X-RapidAPI-Key': API_KEY,
      'X-RapidAPI-Host': 'exercisedb.p.rapidapi.com',
    },
  })

  if (!response.ok) {
    throw new Error('Failed to fetch exercises')
  }

  return response.json()
}