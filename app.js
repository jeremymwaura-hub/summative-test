// ===========================
//  Wordly Dictionary – app.js
// ===========================

// --- DOM References ---
const searchForm       = document.getElementById('search-form');
const searchInput      = document.getElementById('search-input');
const errorMsg         = document.getElementById('error-msg');
const skeleton         = document.getElementById('skeleton');
const resultsSection   = document.getElementById('results');
const resultWord       = document.getElementById('result-word');
const resultPhonetic   = document.getElementById('result-phonetic');
const audioBtn         = document.getElementById('audio-btn');
const favBtn           = document.getElementById('fav-btn');
const meaningsContainer= document.getElementById('meanings-container');
const synonymsSection  = document.getElementById('synonyms-section');
const synonymsList     = document.getElementById('synonyms-list');
const sourceSection    = document.getElementById('source-section');
const sourceLink       = document.getElementById('source-link');
const savedSection     = document.getElementById('saved-section');
const savedList        = document.getElementById('saved-list');
const clearSavedBtn    = document.getElementById('clear-saved-btn');


let currentAudioUrl = '';
let savedWords = JSON.parse(localStorage.getItem('wordly-saved') || '[]');


/** Show an error message and hide results */
function showError(message) {
  errorMsg.textContent = message;
  errorMsg.hidden = false;
  resultsSection.hidden = true;
  skeleton.hidden = true;
}

/** Hide any active error message */
function hideError() {
  errorMsg.hidden = true;
  errorMsg.textContent = '';
}

/** Toggle the loading skeleton visibility */
function setLoading(isLoading) {
  skeleton.hidden = !isLoading;
  if (isLoading) resultsSection.hidden = true;
}

/** Persist saved words to localStorage */
function persistSaved() {
  localStorage.setItem('wordly-saved', JSON.stringify(savedWords));
}

/** Add a word to saved list */
function saveWord(word) {
  if (!savedWords.includes(word)) {
    savedWords.push(word);
    persistSaved();
    renderSavedWords();
  }
}

/** Remove a word from saved list */
function removeWord(word) {
  savedWords = savedWords.filter(w => w !== word);
  persistSaved();
  renderSavedWords();
  // Update fav button if the removed word is currently displayed
  if (resultWord.textContent === word) {
    setFavBtn(false);
  }
}

/** Render the saved words panel */
function renderSavedWords() {
  if (savedWords.length === 0) {
    savedList.innerHTML = '<p class="no-saved">No saved words yet. Search for a word and click Save!</p>';
    return;
  }
  savedList.innerHTML = savedWords
    .map(word => `
      <span class="saved-word-tag">
        <button onclick="fetchDefinition('${word}')" aria-label="Look up ${word}">${word}</button>
        <button class="remove-btn" onclick="removeWord('${word}')" aria-label="Remove ${word}">&#x2715;</button>
      </span>
    `)
    .join('');
}

/** Update the Save/Saved state of the fav button */
function setFavBtn(isSaved) {
  if (isSaved) {
    favBtn.innerHTML = '&#9829; Saved';
    favBtn.classList.add('saved');
    favBtn.setAttribute('aria-label', 'Remove from saved words');
  } else {
    favBtn.innerHTML = '&#9825; Save';
    favBtn.classList.remove('saved');
    favBtn.setAttribute('aria-label', 'Save this word');
  }
}

/**
 * Fetch definition from the Free Dictionary API
 * @param {string} word - The word to look up
 */
async function fetchDefinition(word) {
  const trimmed = word.trim().toLowerCase();

  // --- Validate input ---
  if (!trimmed) {
    showError('Please enter a word before searching.');
    return;
  }

  hideError();
  setLoading(true);
  searchInput.value = trimmed;

  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(trimmed)}`
    );

    // Handle 404 – word not found
    if (response.status === 404) {
      showError(`No definition found for "${trimmed}". Please check the spelling and try again.`);
      return;
    }

    // Handle other HTTP errors
    if (!response.ok) {
      throw new Error(`API returned status ${response.status}`);
    }

    const data = await response.json();
    displayResults(data);

  } catch (error) {
    showError('Unable to fetch results. Please check your internet connection and try again.');
    console.error('Fetch error:', error);
  } finally {
    setLoading(false);
  }
}

/**
 * Parse the API response and update the DOM
 * @param {Array} data - Array of entries returned by the API
 */
function displayResults(data) {
  const entry = data[0];

  // --- Word & Phonetics ---
  const word = entry.word || '';
  resultWord.textContent = word;

  const phonetics = entry.phonetics || [];
  const phoneticText = phonetics.find(p => p.text)?.text || '';
  resultPhonetic.textContent = phoneticText;

  // --- Audio ---
  currentAudioUrl = phonetics.find(p => p.audio && p.audio.trim() !== '')?.audio || '';
  if (currentAudioUrl) {
    audioBtn.hidden = false;
  } else {
    audioBtn.hidden = true;
  }

  // --- Fav button state ---
  setFavBtn(savedWords.includes(word));

  // --- Meanings ---
  meaningsContainer.innerHTML = '';
  const meanings = entry.meanings || [];

  meanings.forEach(meaning => {
    const block = document.createElement('div');
    block.className = 'pos-block';

    // Part of speech badge
    const posLabel = document.createElement('span');
    posLabel.className = 'pos-label';
    posLabel.textContent = meaning.partOfSpeech;
    block.appendChild(posLabel);

    // Definitions list (max 5)
    const ul = document.createElement('ul');
    ul.className = 'def-list';

    const definitions = meaning.definitions.slice(0, 5);
    definitions.forEach((def, index) => {
      const li = document.createElement('li');
      li.className = 'def-item';
      li.innerHTML = `
        <span class="def-num">${index + 1}.</span>
        <div class="def-body">
          <div>${def.definition}</div>
          ${def.example ? `<div class="def-example">"${def.example}"</div>` : ''}
        </div>
      `;
      ul.appendChild(li);
    });

    block.appendChild(ul);
    meaningsContainer.appendChild(block);
  });

  // --- Synonyms ---
  let allSynonyms = [];
  meanings.forEach(m => {
    if (m.synonyms) allSynonyms.push(...m.synonyms);
  });
  allSynonyms = [...new Set(allSynonyms)].slice(0, 14);

  if (allSynonyms.length > 0) {
    synonymsList.innerHTML = allSynonyms
      .map(syn => `<button class="syn-tag" onclick="fetchDefinition('${syn}')">${syn}</button>`)
      .join('');
    synonymsSection.hidden = false;
  } else {
    synonymsSection.hidden = true;
  }

  // --- Source ---
  const sourceUrls = entry.sourceUrls || [];
  if (sourceUrls.length > 0) {
    sourceLink.href = sourceUrls[0];
    sourceLink.textContent = sourceUrls[0];
    sourceSection.hidden = false;
  } else {
    sourceSection.hidden = true;
  }

  // --- Show results ---
  resultsSection.hidden = false;
}

// ===========================
//  Event Listeners
// ===========================

/** Form submission */
searchForm.addEventListener('submit', function (e) {
  e.preventDefault();
  fetchDefinition(searchInput.value);
});

/** Audio playback */
audioBtn.addEventListener('click', function () {
  if (currentAudioUrl) {
    const audio = new Audio(currentAudioUrl);
    audio.play().catch(() => {
      showError('Audio playback failed. Your browser may not support this audio format.');
    });
  }
});

/** Save / unsave word */
favBtn.addEventListener('click', function () {
  const word = resultWord.textContent;
  if (!word) return;

  if (savedWords.includes(word)) {
    removeWord(word);
    setFavBtn(false);
  } else {
    saveWord(word);
    setFavBtn(true);
  }
});

/** Clear all saved words */
clearSavedBtn.addEventListener('click', function () {
  savedWords = [];
  persistSaved();
  renderSavedWords();
  // Reset fav button if a word is currently shown
  if (resultWord.textContent) setFavBtn(false);
});

// ===========================
//  Initialise
// ===========================

// Render any previously saved words on page load
renderSavedWords();
