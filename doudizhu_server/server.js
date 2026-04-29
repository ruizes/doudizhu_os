const http = require('http');
const fs = require('fs');
const path = require('path');
const socketIO = require('socket.io');
const gameController = require('./game/game-controller');
const playerController = require('./game/player');

const PORT = 8080;

const memoryPlayers = {};

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml'
};

const httpServer = http.createServer((req, res) => {
    console.log('HTTP request:', req.url);
    
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }
    
    filePath = path.join(__dirname, '../html_client', filePath);
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if(error.code == 'ENOENT'){
                res.writeHead(404);
                res.end('File not found');
            }
            else {
                res.writeHead(500);
                res.end('Server Error: '+error.code);
            }
        }
        else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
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

httpServer.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`Socket服务器运行在 ws://localhost:${PORT}`);
});

io.on('connection', function (socket) {
    console.log('a user connected:', socket.id);
    socket.emit('welcome', 'hello world!');
    
    socket.on("notify", function (res) {
        console.log('收到通知:', JSON.stringify(res));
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
});

function handleLogin(socket, notifyData, callbackIndex) {
    const uniqueID = notifyData.uniqueID;
    const nickName = notifyData.nickName;
    const avatarUrl = notifyData.avatarUrl;
    
    console.log('玩家登录:', uniqueID, nickName);
    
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

console.log('斗地主游戏服务器启动成功！');
console.log('请在浏览器中打开: http://localhost:' + PORT);
