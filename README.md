# FindIt AI

A Next.js clothing search app with text search, browser-based image matching, price comparison and wishlists.

## Run on Windows, macOS or Linux

Install Node.js 24 with npm. Extract the ZIP, open a terminal in the folder containing package.json and run

```sh
npm install
npm run dev
```

Open http://localhost:3000. For colour classification tests run `npm test`.

## GitHub and hosting

Upload the contents of this folder to GitHub with package.json at the repository root. Include public/vision with its model files and licenses. Keep .data, node_modules, .next and environment files out of Git.

To publish, use a Node.js 24 server with a persistent writable disk and HTTPS. Run `npm install`, then `npm run build`, then `npm start`. GitHub Pages alone cannot run the server routes. Live product results depend on store availability and internet access.

The app creates a new SQLite database in .data at first use. Set FINDIT_DATA_DIR to a persistent directory outside the public folder to change its location. Use one server instance. Wishlists use a browser cookie. No existing user data is included.
