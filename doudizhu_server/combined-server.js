const http = require('http');
const fs = require('fs');
const path = require('path');
const socketIO = require('socket.io');
const playerController = require('./game/player');

const PORT = 3500;
const memoryPlayers = {};

const htmlClientDir = path.normalize(path.join(__dirname, '..', 'html_client'));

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

const httpServer = http.createServer(function(req, res) {
  console.log('HTTP Request:', req.url);
  
  let urlPath = req.url;
  if (urlPath === '/' || urlPath === '') {
    urlPath = '/index.html';
  }
  
  const queryIndex = urlPath.indexOf('?');
  if (queryIndex > 0) {
    urlPath = urlPath.substring(0, queryIndex);
  }
  
  const filePath = path.normalize(path.join(htmlClientDir, urlPath));
  
  if (!filePath.startsWith(htmlClientDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  
  const extname = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[extname] || 'application/octet-stream';
  
  fs.readFile(filePath, function(error, content) {
    if (error) {
      console.log('File not found:', filePath);
      res.writeHead(404);
      res.end('Not Found');
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

const io = socketIO(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  transports: ['websocket', 'polling']
});

io.on('connection', function (socket) {
  console.log('User connected:', socket.id);
  socket.emit('welcome', 'hello world!');
  
  socket.on("notify", function (res) {
    console.log('Notify received:', JSON.stringify(res));
    let notifyData = res.data;
    let callbackIndex = res.callBackIndex;
    let msg = res.msg;
    
    switch (msg){
      case 'login':
        handleLogin(socket, notifyData, callbackIndex);
        break;
      default:
        break;
    }
  });
  
  socket.on('disconnect', function() {
    console.log('User disconnected:', socket.id);
  });
});

function handleLogin(socket, notifyData, callbackIndex) {
  const uniqueID = notifyData.uniqueID;
  const nickName = notifyData.nickName;
  const avatarUrl = notifyData.avatarUrl;
  
  console.log('Player login:', uniqueID, nickName);
  
  if (!memoryPlayers[uniqueID]) {
    let uid = '1';
    for (let i = 0; i < 7; i++) {
      uid += Math.floor(Math.random() * 10);
    }
    memoryPlayers[uniqueID] = {
      uid: uid,
      nickName: nickName,
      avatarUrl: avatarUrl,
      houseCardCount: 100
    };
  } else {
    memoryPlayers[uniqueID].nickName = nickName;
    memoryPlayers[uniqueID].avatarUrl = avatarUrl;
  }
  
  const player = memoryPlayers[uniqueID];
  
  playerController.createPlayer(socket, {
    uid: player.uid,
    nickName: player.nickName,
    avatarUrl: player.avatarUrl,
    houseCardCount: player.houseCardCount,
    callBackIndex: callbackIndex
  });
}

httpServer.listen(PORT, function() {
  console.log('========================================');
  console.log('  斗地主游戏服务器启动成功！');
  console.log('========================================');
  console.log('  访问地址: http://localhost:' + PORT);
  console.log('========================================');
});
