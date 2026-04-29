const socket = require('socket.io');
const config = require("./config.json");
const app = socket('3000');
const playerController = require('./game/player');

const memoryPlayers = {};

console.log('listen on 3000');

app.on('connection', function (socket) {
    console.log('a user connected');
    socket.emit('welcome', 'hello world!');
    socket.on("notify", function (res) {
        console.log(' a user notify = ' + JSON.stringify(res));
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
    })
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
