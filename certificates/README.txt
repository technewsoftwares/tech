Tech New Softwares | Static certificate records

1. Extract the ZIP. Double-click internships.html on your computer. Use a file:// address for preparation. Live Server and the public website show only verification.
2. Click Internship Certificates and enter the details. Click Generate once per certificate. Download BOTH files from that same preview. Each new generation creates a new ID.
3. Copy the .json file here with its original name. Keep a private backup. Only publish details the intern approves for public sharing. Anyone with the URL can read this file. Public repositories may expose all records.
4. Deploy the website files at the root of technewsoftwares.in. Keep the certificates folder alongside internships.html. The QR opens https://technewsoftwares.in/internships.html with the ID in its URL fragment. Do not upload this ZIP as a single file.
5. Test on a phone after deployment. Print the full ID and matching PNG on the certificate. New records require publishing the new JSON file. Local verification opens the live website.
6. Revoke by replacing the JSON content with {"id":"EXACT-ORIGINAL-ID","status":"revoked"} using the actual ID. Keep the filename, redeploy, clear any hosting cache and test again.

The original site files changed are index.html, internships.html, footer.html and css/internships.css. Include the two new scripts js/certificates.js and js/qrcode.js. Use the supplied js/main.js if upgrading from an older project. No credentials, server process, database or installation required.
