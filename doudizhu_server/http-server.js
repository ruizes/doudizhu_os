const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const htmlClientDir = path.join(__dirname, '..', 'html_client');

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(function(req, res) {
  console.log('Request:', req.url);
  
  let filePath = req.url;
  if (filePath === '/' || filePath === '') {
    filePath = '/index.html';
  }
  
  const queryIndex = filePath.indexOf('?');
  if (queryIndex > 0) {
    filePath = filePath.substring(0, queryIndex);
  }
  
  const fullPath = path.join(htmlClientDir, filePath);
  const extname = path.extname(fullPath).toLowerCase();
  const contentType = mimeTypes[extname] || 'application/octet-stream';
  
  fs.readFile(fullPath, function(error, content) {
    if (error) {
      console.log('Error reading file:', fullPath, error.code);
      res.writeHead(404);
      res.end('File not found');
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

server.listen(PORT, function() {
  console.log('HTTP server running at http://localhost:' + PORT);
  console.log('HTML directory:', htmlClientDir);
});
