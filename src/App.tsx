import { useState } from 'react';

function App() {
  const [query, setQuery] = useState('');

  return (
    <div className="app">
      <header className="app-header">
        <h1>Google Gemini Clone</h1>
        <p>Start building your React + Gemini UI here.</p>
      </header>

      <main className="app-main">
        <label htmlFor="prompt">Ask Gemini</label>
        <textarea
          id="prompt"
          rows={6}
          placeholder="Type your prompt..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button">Submit</button>
      </main>
    </div>
  );
}

export default App;
