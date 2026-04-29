const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const config = require("./config.json");
const mydb = require('./utility/db');
const playerController = require('./game/player');
const gameController = require('./game/game-controller');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

if (config.mysqlConfig) {
    mydb.connect(config.mysqlConfig);
}

const CARD_VALUES = {
    '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15, '小王': 16, '大王': 17
};

const CARD_TYPES = {
    SINGLE: 'single',
    PAIR: 'pair',
    TRIPLE: 'triple',
    TRIPLE_ONE: 'triple_one',
    TRIPLE_TWO: 'triple_two',
    STRAIGHT: 'straight',
    STRAIGHT_PAIR: 'straight_pair',
    PLANE: 'plane',
    PLANE_SINGLE: 'plane_single',
    PLANE_PAIR: 'plane_pair',
    FOUR_TWO: 'four_two',
    FOUR_TWO_PAIR: 'four_two_pair',
    BOMB: 'bomb',
    ROCKET: 'rocket'
};

function getCardValue(card) {
    if (card.includes('小王')) return 16;
    if (card.includes('大王')) return 17;
    const match = card.match(/(\d+|J|Q|K|A|2)/);
    if (match) {
        return CARD_VALUES[match[1]];
    }
    return 0;
}

function getCardDisplay(card) {
    if (card.includes('小王')) return '小王';
    if (card.includes('大王')) return '大王';
    const match = card.match(/(\d+|J|Q|K|A|2)/);
    return match ? match[1] : card;
}

function sortCards(cards) {
    return cards.sort((a, b) => getCardValue(a) - getCardValue(b));
}

function getCardCounts(cards) {
    const counts = {};
    cards.forEach(card => {
        const value = getCardValue(card);
        counts[value] = (counts[value] || 0) + 1;
    });
    return counts;
}

function analyzeCards(cards) {
    if (cards.length === 0) return null;
    
    const sortedCards = sortCards([...cards]);
    const counts = getCardCounts(sortedCards);
    const values = Object.keys(counts).map(Number).sort((a, b) => a - b);
    const countValues = Object.values(counts);
    
    if (cards.length === 2) {
        if (sortedCards.includes('小王') && sortedCards.includes('大王')) {
            return { type: CARD_TYPES.ROCKET, value: 100, cards: sortedCards };
        }
    }
    
    if (cards.length === 1) {
        return { type: CARD_TYPES.SINGLE, value: getCardValue(sortedCards[0]), cards: sortedCards };
    }
    
    if (cards.length === 2) {
        if (countValues[0] === 2) {
            return { type: CARD_TYPES.PAIR, value: values[0], cards: sortedCards };
        }
    }
    
    if (cards.length === 3) {
        if (countValues[0] === 3) {
            return { type: CARD_TYPES.TRIPLE, value: values[0], cards: sortedCards };
        }
    }
    
    if (cards.length === 4) {
        if (countValues[0] === 4) {
            return { type: CARD_TYPES.BOMB, value: values[0], cards: sortedCards };
        }
        
        if (countValues.includes(3) && countValues.includes(1)) {
            const tripleValue = values.find(v => counts[v] === 3);
            return { type: CARD_TYPES.TRIPLE_ONE, value: tripleValue, cards: sortedCards };
        }
    }
    
    if (cards.length === 5) {
        if (countValues.includes(3) && countValues.includes(2)) {
            const tripleValue = values.find(v => counts[v] === 3);
            return { type: CARD_TYPES.TRIPLE_TWO, value: tripleValue, cards: sortedCards };
        }
        
        if (values.length === 5 && 
            values.every((v, i) => i === 0 || v === values[i-1] + 1) &&
            values[0] >= 3 && values[values.length-1] <= 14) {
            return { type: CARD_TYPES.STRAIGHT, value: values[values.length-1], length: 5, cards: sortedCards };
        }
    }
    
    if (cards.length >= 5 && 
        values.every((v, i) => i === 0 || v === values[i-1] + 1) &&
        values[0] >= 3 && values[values.length-1] <= 14 &&
        countValues.every(c => c === 1)) {
        return { type: CARD_TYPES.STRAIGHT, value: values[values.length-1], length: values.length, cards: sortedCards };
    }
    
    if (cards.length >= 6 && cards.length % 2 === 0 &&
        values.every((v, i) => i === 0 || v === values[i-1] + 1) &&
        values[0] >= 3 && values[values.length-1] <= 14 &&
        countValues.every(c => c === 2)) {
        return { type: CARD_TYPES.STRAIGHT_PAIR, value: values[values.length-1], length: values.length, cards: sortedCards };
    }
    
    if (countValues.includes(4)) {
        const fourValue = values.find(v => counts[v] === 4);
        const otherCounts = countValues.filter(c => c !== 4);
        
        if (otherCounts.length === 2 && otherCounts.every(c => c === 1)) {
            return { type: CARD_TYPES.FOUR_TWO, value: fourValue, cards: sortedCards };
        }
        if (otherCounts.length === 1 && otherCounts[0] === 2) {
            return { type: CARD_TYPES.FOUR_TWO, value: fourValue, cards: sortedCards };
        }
        
        if (otherCounts.length === 2 && otherCounts.every(c => c === 2)) {
            return { type: CARD_TYPES.FOUR_TWO_PAIR, value: fourValue, cards: sortedCards };
        }
    }
    
    return null;
}

function canBeat(cards, lastCards) {
    if (!lastCards || lastCards.length === 0) return true;
    
    const currentType = analyzeCards(cards);
    const lastType = analyzeCards(lastCards);
    
    if (!currentType) return false;
    
    if (currentType.type === CARD_TYPES.ROCKET) return true;
    if (currentType.type === CARD_TYPES.BOMB) {
        if (lastType.type === CARD_TYPES.ROCKET) return false;
        if (lastType.type === CARD_TYPES.BOMB) {
            return currentType.value > lastType.value;
        }
        return true;
    }
    
    if (currentType.type !== lastType.type) return false;
    
    if (currentType.length && currentType.length !== lastType.length) return false;
    
    return currentType.value > lastType.value;
}

const ENDGAME_SCENARIOS = [
    {
        id: 1,
        name: "经典残局一：十八罗汉对四大金刚",
        playerCards: ['♠3', '♥4', '♣5', '♦6', '♠7', '♥8', '♣9', '♦10', '♠J', '♥Q', '♣K', '♦A', '♠2', '♥3', '♣4', '♦5', '♠6', '♥7'],
        enemyCards: ['小王', '大王', '♠2', '♥2', '♠A', '♥A', '♠K', '♥K'],
        description: "你的牌（18张）：3,4,5,6,7,8,9,10,J,Q,K,A,2,3,4,5,6,7\n对手明牌（8张）：双王，22，AA，KK"
    },
    {
        id: 2,
        name: "经典残局二：地主剩8张",
        playerCards: ['♠3', '♥3', '♣4', '♦4', '♠5', '♥5', '♠6', '♠7', '♥7', '♠8', '♠9', '♠10', '♠J', '♠Q', '♠K', '♠A'],
        enemyCards: ['小王', '大王', '♠2', '♥2', '♣2', '♠3', '♥3', '♣3'],
        description: "你的牌（16张）：33,44,55,6,77,8,9,10,J,Q,K,A\n对手明牌（8张）：双王，222，333"
    },
    {
        id: 3,
        name: "经典残局三：农民必胜局",
        playerCards: ['♠3', '♥3', '♣3', '♠4', '♥4', '♠5', '♥5', '♠6', '♥6', '♠7', '♠8', '♠9', '♠10', '♠J', '♠2'],
        enemyCards: ['小王', '大王', '♠A', '♥A', '♣A', '♦A', '♠2', '♥2'],
        description: "你的牌（15张）：333,44,55,66,7,8,9,10,J,2\n对手明牌（8张）：双王，AAAA，22"
    },
    {
        id: 4,
        name: "经典残局四：考验策略",
        playerCards: ['♠3', '♣4', '♥5', '♦6', '♠7', '♥8', '♣9', '♦10', '♠J', '♥Q', '♣K', '♦A', '♠2'],
        enemyCards: ['小王', '大王', '♠2', '♥2', '♠3', '♥3', '♠4', '♥4'],
        description: "你的牌（13张）：3,4,5,6,7,8,9,10,J,Q,K,A,2\n对手明牌（8张）：双王，22，33，44"
    },
    {
        id: 5,
        name: "经典残局五：炸弹对决",
        playerCards: ['♠3', '♥3', '♣3', '♦3', '♠4', '♥4', '♣4', '♦4', '♠5', '♥5', '♠6'],
        enemyCards: ['小王', '大王', '♠2', '♥2', '♣2', '♦2', '♠A', '♥A'],
        description: "你的牌（11张）：3333,4444,55,6\n对手明牌（8张）：双王，2222，AA"
    }
];

class EndgameRoom {
    constructor(scenario) {
        this.scenario = scenario;
        this.playerCards = sortCards([...scenario.playerCards]);
        this.enemyCards = sortCards([...scenario.enemyCards]);
        this.currentTurn = 'player';
        this.lastCards = [];
        this.lastPlayer = '';
        this.gameOver = false;
        this.winner = null;
        this.history = [];
    }
    
    getState() {
        return {
            playerCards: this.playerCards,
            enemyCards: this.enemyCards,
            currentTurn: this.currentTurn,
            lastCards: this.lastCards,
            lastPlayer: this.lastPlayer,
            gameOver: this.gameOver,
            winner: this.winner,
            history: this.history
        };
    }
    
    playerPlay(cards) {
        if (this.gameOver) return { success: false, message: '游戏已结束' };
        if (this.currentTurn !== 'player') return { success: false, message: '不是你的回合' };
        
        const cardType = analyzeCards(cards);
        if (!cardType) return { success: false, message: '无效的牌型' };
        
        if (this.lastCards.length > 0 && this.lastPlayer !== 'player') {
            if (!canBeat(cards, this.lastCards)) {
                return { success: false, message: '出的牌必须大于上家' };
            }
        }
        
        for (const card of cards) {
            const index = this.playerCards.indexOf(card);
            if (index === -1) return { success: false, message: '你没有这些牌' };
            this.playerCards.splice(index, 1);
        }
        
        this.history.push({ player: 'player', cards: cards });
        this.lastCards = cards;
        this.lastPlayer = 'player';
        
        if (this.playerCards.length === 0) {
            this.gameOver = true;
            this.winner = 'player';
            return { success: true, gameOver: true, winner: 'player', state: this.getState() };
        }
        
        this.currentTurn = 'enemy';
        return { success: true, state: this.getState() };
    }
    
    playerPass() {
        if (this.gameOver) return { success: false, message: '游戏已结束' };
        if (this.currentTurn !== 'player') return { success: false, message: '不是你的回合' };
        if (this.lastCards.length === 0 || this.lastPlayer === 'player') {
            return { success: false, message: '你不能不出' };
        }
        
        this.history.push({ player: 'player', cards: [], action: 'pass' });
        this.currentTurn = 'enemy';
        return { success: true, state: this.getState() };
    }
    
    enemyPlay() {
        if (this.gameOver) return { success: false, message: '游戏已结束' };
        if (this.currentTurn !== 'enemy') return { success: false, message: '不是对手的回合' };
        
        const playCards = this.findBestPlay();
        
        if (playCards.length === 0) {
            this.history.push({ player: 'enemy', cards: [], action: 'pass' });
            this.currentTurn = 'player';
            return { success: true, cards: [], action: 'pass', state: this.getState() };
        }
        
        for (const card of playCards) {
            const index = this.enemyCards.indexOf(card);
            if (index !== -1) {
                this.enemyCards.splice(index, 1);
            }
        }
        
        this.history.push({ player: 'enemy', cards: playCards });
        this.lastCards = playCards;
        this.lastPlayer = 'enemy';
        
        if (this.enemyCards.length === 0) {
            this.gameOver = true;
            this.winner = 'enemy';
            return { success: true, cards: playCards, gameOver: true, winner: 'enemy', state: this.getState() };
        }
        
        this.currentTurn = 'player';
        return { success: true, cards: playCards, state: this.getState() };
    }
    
    findBestPlay() {
        if (this.lastCards.length === 0 || this.lastPlayer === 'enemy') {
            return this.findFirstPlay();
        }
        
        return this.findBeatingPlay();
    }
    
    findFirstPlay() {
        const counts = getCardCounts(this.enemyCards);
        const values = Object.keys(counts).map(Number).sort((a, b) => a - b);
        
        for (const value of values) {
            if (counts[value] === 1 && value <= 10) {
                const card = this.enemyCards.find(c => getCardValue(c) === value);
                return [card];
            }
        }
        
        for (const value of values) {
            if (counts[value] === 2 && value <= 10) {
                const cards = this.enemyCards.filter(c => getCardValue(c) === value);
                return cards;
            }
        }
        
        for (const value of values) {
            if (counts[value] === 1) {
                const card = this.enemyCards.find(c => getCardValue(c) === value);
                return [card];
            }
        }
        
        return [this.enemyCards[0]];
    }
    
    findBeatingPlay() {
        const lastType = analyzeCards(this.lastCards);
        if (!lastType) return [];
        
        const possiblePlays = [];
        const counts = getCardCounts(this.enemyCards);
        const values = Object.keys(counts).map(Number).sort((a, b) => a - b);
        
        if (lastType.type === CARD_TYPES.SINGLE) {
            for (const value of values) {
                if (counts[value] >= 1 && value > lastType.value) {
                    const card = this.enemyCards.find(c => getCardValue(c) === value);
                    possiblePlays.push({ cards: [card], value: value, type: CARD_TYPES.SINGLE });
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.PAIR) {
            for (const value of values) {
                if (counts[value] >= 2 && value > lastType.value) {
                    const cards = this.enemyCards.filter(c => getCardValue(c) === value).slice(0, 2);
                    possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.PAIR });
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.TRIPLE) {
            for (const value of values) {
                if (counts[value] >= 3 && value > lastType.value) {
                    const cards = this.enemyCards.filter(c => getCardValue(c) === value).slice(0, 3);
                    possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.TRIPLE });
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.TRIPLE_ONE) {
            for (const value of values) {
                if (counts[value] >= 3 && value > lastType.value) {
                    const tripleCards = this.enemyCards.filter(c => getCardValue(c) === value).slice(0, 3);
                    const otherCards = this.enemyCards.filter(c => getCardValue(c) !== value);
                    if (otherCards.length >= 1) {
                        const cards = [...tripleCards, otherCards[0]];
                        possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.TRIPLE_ONE });
                    }
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.TRIPLE_TWO) {
            for (const value of values) {
                if (counts[value] >= 3 && value > lastType.value) {
                    const tripleCards = this.enemyCards.filter(c => getCardValue(c) === value).slice(0, 3);
                    const otherValues = values.filter(v => v !== value && counts[v] >= 2);
                    if (otherValues.length >= 1) {
                        const pairCards = this.enemyCards.filter(c => getCardValue(c) === otherValues[0]).slice(0, 2);
                        const cards = [...tripleCards, ...pairCards];
                        possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.TRIPLE_TWO });
                    }
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.STRAIGHT) {
            const length = lastType.length;
            const validValues = values.filter(v => v >= 3 && v <= 14);
            validValues.sort((a, b) => a - b);
            
            for (let start = 0; start <= validValues.length - length; start++) {
                let valid = true;
                for (let i = 1; i < length; i++) {
                    if (validValues[start + i] !== validValues[start] + i) {
                        valid = false;
                        break;
                    }
                }
                
                if (valid && validValues[start + length - 1] > lastType.value) {
                    const cards = [];
                    for (let i = 0; i < length; i++) {
                        const card = this.enemyCards.find(c => getCardValue(c) === validValues[start + i]);
                        if (card) cards.push(card);
                    }
                    if (cards.length === length) {
                        possiblePlays.push({ 
                            cards: cards, 
                            value: validValues[start + length - 1], 
                            type: CARD_TYPES.STRAIGHT,
                            length: length
                        });
                    }
                }
            }
        }
        
        for (const value of values) {
            if (counts[value] === 4) {
                const cards = this.enemyCards.filter(c => getCardValue(c) === value);
                if (lastType.type === CARD_TYPES.BOMB) {
                    if (value > lastType.value) {
                        possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.BOMB, isBomb: true });
                    }
                } else {
                    possiblePlays.push({ cards: cards, value: value, type: CARD_TYPES.BOMB, isBomb: true });
                }
            }
        }
        
        if (this.enemyCards.includes('小王') && this.enemyCards.includes('大王')) {
            possiblePlays.push({ 
                cards: ['小王', '大王'], 
                value: 100, 
                type: CARD_TYPES.ROCKET,
                isBomb: true 
            });
        }
        
        if (possiblePlays.length === 0) return [];
        
        possiblePlays.sort((a, b) => {
            if (a.isBomb && !b.isBomb) return 1;
            if (!a.isBomb && b.isBomb) return -1;
            return a.value - b.value;
        });
        
        return possiblePlays[0].cards;
    }
}

const activeRooms = new Map();

io.on('connection', function (socket) {
    console.log('a user connected');
    socket.emit('welcome', 'hello world!');
    
    socket.on("notify", function (res) {
        console.log('a user notify = ' + JSON.stringify(res));
        let notifyData = res.data;
        let callbackIndex = res.callBackIndex;
        let msg = res.msg;
        
        const notify = function (msg, index, data) {
            socket.emit('notify', { msg: msg, callBackIndex: index, data: data });
        };
        
        switch (msg){
            case 'login':
                if (config.mysqlConfig) {
                    mydb.checkPlayer(notifyData.uniqueID, function (err, data) {
                        if (err) {
                            console.log('err = ' + err);
                        } else {
                            if (data.length === 0) {
                                console.log("不存在这个玩家");
                                let uid = '1';
                                for (let i = 0; i < 7; i++) {
                                    uid += Math.floor(Math.random() * 10);
                                }
                                mydb.insertPlayerInfo({
                                    unique_id: notifyData.uniqueID,
                                    uid: uid,
                                    nick_name: notifyData.nickName,
                                    avatar_url: notifyData.avatarUrl,
                                    house_card_count: 5
                                });
                                playerController.createPlayer(socket, {
                                    uid: uid,
                                    nickName: notifyData.nickName,
                                    avatarUrl: notifyData.avatarUrl,
                                    houseCardCount: 5,
                                    callBackIndex: callbackIndex
                                });
                            } else {
                                mydb.updatePlayerInfo('unique_id',notifyData.uniqueID, {
                                    nick_name: notifyData.nickName,
                                    avatar_url: notifyData.avatarUrl
                                });
                                playerController.createPlayer(socket, {
                                    uid: data[0].uid,
                                    nickName: notifyData.nickName,
                                    avatarUrl: notifyData.avatarUrl,
                                    houseCardCount: data[0].house_card_count,
                                    callBackIndex: callbackIndex
                                });
                            }
                        }
                    });
                } else {
                    notify('login', callbackIndex, {
                        uid: 'guest',
                        nickName: '游客',
                        avatarUrl: '',
                        houseCardCount: 999
                    });
                }
                break;
                
            case 'create_room':
                console.log('创建房间');
                gameController.createRoom(notifyData, function (err, resp) {
                    if (err) {
                        console.log('create room err = ' + err);
                    } else {
                        notify('create_room', callbackIndex, {roomID: resp});
                    }
                });
                break;
                
            case 'join_room':
                gameController.joinRoom(notifyData.roomID, socket, function (err, resp) {
                    let roomInfo = {};
                    if (err) {
                        console.log('join room err = ' + err);
                    } else {
                        roomInfo = resp;
                    }
                    notify('join_room', callbackIndex, {err: err, data: roomInfo});
                });
                break;
                
            default:
                break;
        }
    });
    
    socket.on('endgame:list', function(callback) {
        callback(ENDGAME_SCENARIOS.map(s => ({
            id: s.id,
            name: s.name,
            description: s.description
        })));
    });
    
    socket.on('endgame:start', function(scenarioId, callback) {
        const scenario = ENDGAME_SCENARIOS.find(s => s.id === scenarioId);
        if (!scenario) {
            callback({ success: false, message: '找不到该残局' });
            return;
        }
        
        const room = new EndgameRoom(scenario);
        const roomId = socket.id + '_' + Date.now();
        activeRooms.set(roomId, room);
        socket.roomId = roomId;
        
        callback({ success: true, state: room.getState() });
    });
    
    socket.on('endgame:play', function(cards, callback) {
        if (!socket.roomId || !activeRooms.has(socket.roomId)) {
            callback({ success: false, message: '请先开始游戏' });
            return;
        }
        
        const room = activeRooms.get(socket.roomId);
        const result = room.playerPlay(cards);
        callback(result);
    });
    
    socket.on('endgame:pass', function(callback) {
        if (!socket.roomId || !activeRooms.has(socket.roomId)) {
            callback({ success: false, message: '请先开始游戏' });
            return;
        }
        
        const room = activeRooms.get(socket.roomId);
        const result = room.playerPass();
        
        if (result.success && !result.gameOver) {
            setTimeout(() => {
                const enemyResult = room.enemyPlay();
                io.to(socket.id).emit('endgame:enemyPlay', enemyResult);
            }, 1000);
        }
        
        callback(result);
    });
    
    socket.on('endgame:hint', function(callback) {
        if (!socket.roomId || !activeRooms.has(socket.roomId)) {
            callback({ success: false, message: '请先开始游戏' });
            return;
        }
        
        const room = activeRooms.get(socket.roomId);
        const hints = findHintCards(room);
        callback({ success: true, hints: hints });
    });
    
    socket.on('disconnect', function() {
        console.log('user disconnected');
        if (socket.roomId) {
            activeRooms.delete(socket.roomId);
        }
    });
});

function findHintCards(room) {
    const hints = [];
    const playerCards = room.playerCards;
    const lastCards = room.lastCards;
    const lastPlayer = room.lastPlayer;
    
    if (lastCards.length === 0 || lastPlayer === 'player') {
        const counts = getCardCounts(playerCards);
        const values = Object.keys(counts).map(Number).sort((a, b) => a - b);
        
        for (const value of values) {
            if (counts[value] === 1 && value <= 10) {
                const card = playerCards.find(c => getCardValue(c) === value);
                hints.push([card]);
            }
        }
        
        for (const value of values) {
            if (counts[value] === 2 && value <= 10) {
                const cards = playerCards.filter(c => getCardValue(c) === value);
                hints.push(cards);
            }
        }
    } else {
        const counts = getCardCounts(playerCards);
        const values = Object.keys(counts).map(Number).sort((a, b) => a - b);
        const lastType = analyzeCards(lastCards);
        
        if (!lastType) return hints;
        
        if (lastType.type === CARD_TYPES.SINGLE) {
            for (const value of values) {
                if (counts[value] >= 1 && value > lastType.value) {
                    const card = playerCards.find(c => getCardValue(c) === value);
                    hints.push([card]);
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.PAIR) {
            for (const value of values) {
                if (counts[value] >= 2 && value > lastType.value) {
                    const cards = playerCards.filter(c => getCardValue(c) === value).slice(0, 2);
                    hints.push(cards);
                }
            }
        }
        
        if (lastType.type === CARD_TYPES.TRIPLE) {
            for (const value of values) {
                if (counts[value] >= 3 && value > lastType.value) {
                    const cards = playerCards.filter(c => getCardValue(c) === value).slice(0, 3);
                    hints.push(cards);
                }
            }
        }
        
        for (const value of values) {
            if (counts[value] === 4) {
                const cards = playerCards.filter(c => getCardValue(c) === value);
                if (lastType.type === CARD_TYPES.BOMB) {
                    if (value > lastType.value) {
                        hints.push(cards);
                    }
                } else {
                    hints.push(cards);
                }
            }
        }
        
        if (playerCards.includes('小王') && playerCards.includes('大王')) {
            hints.push(['小王', '大王']);
        }
    }
    
    return hints.slice(0, 5);
}

const PORT = process.env.PORT || 8080;
server.listen(PORT, function() {
    console.log('Server running on port ' + PORT);
    console.log('Open http://localhost:' + PORT + ' to play');
});
