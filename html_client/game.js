const Game = {
    socket: null,
    callBackMap: {},
    callBackIndex: 1,
    playerInfo: null,
    roomID: null,
    mySeatIndex: -1,
    playerData: [],
    myCards: [],
    selectedCards: [],
    remainingCards: {},
    currentPlayerIndex: -1,
    landlordIndex: -1,
    baseMultiplier: 1,
    myMultiplier: 1,
    gameState: 'waiting',
    landlordCards: [],

    init: function() {
        this.connect();
    },

    connect: function() {
        try {
            this.socket = io(CONFIG.SERVER_URL, {
                transports: ['websocket', 'polling']
            });

            this.socket.on('connect', () => {
                console.log('已连接到服务器');
            });

            this.socket.on('disconnect', () => {
                console.log('与服务器断开连接');
                Utils.showTips('与服务器断开连接');
            });

            this.socket.on('notify', (data) => {
                console.log('收到通知:', data);
                this.handleNotify(data);
            });

            this.socket.on('welcome', (msg) => {
                console.log('服务器欢迎:', msg);
            });

            this.socket.on('connect_error', (err) => {
                console.error('连接错误:', err);
                Utils.showTips('连接服务器失败，请检查服务器是否启动');
            });
        } catch (e) {
            console.error('连接失败:', e);
            Utils.showTips('连接失败: ' + e.message);
        }
    },

    handleNotify: function(data) {
        const msg = data.msg;
        const notifyData = data.data;
        const callBackIndex = data.callBackIndex;

        console.log('处理消息:', msg, '数据:', notifyData);

        if (msg === 'syncData' && notifyData && notifyData.msg) {
            this.handleGameEvent(notifyData.msg, notifyData.data);
        } else {
            this.handleGameEvent(msg, notifyData);
        }

        if (callBackIndex && this.callBackMap[callBackIndex]) {
            const cb = this.callBackMap[callBackIndex];
            if (notifyData && notifyData.err) {
                cb(notifyData.err);
            } else {
                cb(null, notifyData);
            }
            delete this.callBackMap[callBackIndex];
        }
    },

    handleGameEvent: function(event, data) {
        console.log('游戏事件:', event, data);
        switch (event) {
            case 'login':
                this.onLogin(data);
                break;
            case 'create_room':
                this.onCreateRoom(data);
                break;
            case 'join_room':
                this.onJoinRoom(data);
                break;
            case 'syncData':
                if (data && data.msg) {
                    this.handleGameEvent(data.msg, data.data);
                } else {
                    this.onSyncData(data);
                }
                break;
            case 'cards_dealt':
                this.onCardsDealt(data);
                break;
            case 'call_landlord_start':
                this.onCallLandlordStart(data);
                break;
            case 'player_call_landlord':
                this.onPlayerCallLandlord(data);
                break;
            case 'landlord_selected':
                this.onLandlordSelected(data);
                break;
            case 'double_phase_start':
                this.onDoublePhaseStart(data);
                break;
            case 'player_double':
                this.onPlayerDouble(data);
                break;
            case 'game_start':
                this.onGameStart(data);
                break;
            case 'player_play_cards':
                this.onPlayerPlayCards(data);
                break;
            case 'player_pass':
                this.onPlayerPass(data);
                break;
            case 'turn_change':
                this.onTurnChange(data);
                break;
            case 'game_end':
                this.onGameEnd(data);
                break;
            case 'play_cards_error':
                this.onPlayCardsError(data);
                break;
            default:
                console.log('未处理的事件:', event);
        }
    },

    notify: function(msg, data) {
        console.log('发送消息:', msg, '数据:', data, '索引:', this.callBackIndex);
        this.socket.emit('notify', {
            msg: msg,
            callBackIndex: this.callBackIndex,
            data: data
        });
        this.callBackIndex++;
    },

    request: function(msg, data, cb) {
        if (cb) {
            this.callBackMap[this.callBackIndex] = cb;
        }
        this.notify(msg, data);
    },

    login: function(nickname, cb) {
        const uniqueId = Utils.generateUniqueId();
        this.request('login', {
            uniqueID: uniqueId,
            nickName: nickname,
            avatarUrl: ''
        }, (err, data) => {
            if (!err && data) {
                this.onLogin(data);
            }
            if (cb) cb(err, data);
        });
    },

    onLogin: function(data) {
        console.log('登录成功:', data);
        this.playerInfo = data;
        document.getElementById('player-nickname').textContent = data.nickName;
        document.getElementById('player-cards').textContent = data.houseCardCount || 0;
        Utils.showScene('lobby-scene');
    },

    createRoom: function(options) {
        this.request('create_room', options, (err, data) => {
            if (err) {
                console.error('创建房间失败:', err);
                Utils.showTips('创建房间失败: ' + err);
            }
        });
    },

    onCreateRoom: function(data) {
        console.log('房间创建成功:', data);
        this.roomID = data.roomID;
        document.getElementById('current-room-id').textContent = data.roomID;
        document.getElementById('room-info').classList.remove('hidden');
        Utils.showTips('房间创建成功，房间号: ' + data.roomID);
    },

    joinRoom: function(roomID) {
        this.request('join_room', { roomID: roomID }, (err, data) => {
            if (err) {
                console.error('加入房间失败:', err);
                Utils.showTips('加入房间失败: ' + err);
            }
        });
    },

    onJoinRoom: function(data) {
        if (data && data.err) {
            Utils.showTips('加入房间失败: ' + data.err);
            return;
        }
        console.log('加入房间成功:', data);
        this.roomID = data.data && data.data.roomID ? data.data.roomID : this.roomID;
        Utils.showTips('加入房间成功');
    },

    onSyncData: function(data) {
        console.log('同步数据:', data);
        if (data && data.seatIndex !== undefined) {
            this.mySeatIndex = data.seatIndex;
        }
        if (data && data.playerData) {
            this.playerData = data.playerData;
            this.updatePlayerNames();
        }
    },

    notifyGameSceneLoadEnd: function() {
        Utils.showScene('game-scene');
        document.getElementById('game-room-id').textContent = this.roomID;
        this.notify('gameSceneLoadEnd', {});
    },

    updatePlayerNames: function() {
        const myNameEl = document.getElementById('my-name');
        if (myNameEl && this.playerData[this.mySeatIndex]) {
            myNameEl.textContent = this.playerData[this.mySeatIndex].nickName || '我';
        }
    },

    onCardsDealt: function(data) {
        console.log('发牌完成:', data);
        Utils.showTips('发牌完成，准备叫地主...');
    },

    onCallLandlordStart: function(data) {
        console.log('叫地主开始:', data);
        this.gameState = 'call_landlord';
        Utils.showTips('叫地主开始');
        
        this.showCallLandlordPanel();
        
        if (data.startIndex === this.mySeatIndex) {
            this.enableCallLandlordButtons();
            Utils.showTips('轮到你叫地主了');
        } else {
            this.disableCallLandlordButtons();
        }
    },

    showCallLandlordPanel: function() {
        const panel = document.getElementById('call-landlord-panel');
        if (panel) {
            panel.classList.remove('hidden');
        }
    },

    hideCallLandlordPanel: function() {
        const panel = document.getElementById('call-landlord-panel');
        if (panel) {
            panel.classList.add('hidden');
        }
    },

    enableCallLandlordButtons: function() {
        const panel = document.getElementById('call-landlord-panel');
        if (panel) {
            const buttons = panel.querySelectorAll('button');
            buttons.forEach(btn => {
                btn.disabled = false;
            });
        }
    },

    disableCallLandlordButtons: function() {
        const panel = document.getElementById('call-landlord-panel');
        if (panel) {
            const buttons = panel.querySelectorAll('button');
            buttons.forEach(btn => {
                btn.disabled = true;
            });
        }
    },

    callLandlord: function(bid) {
        console.log('叫地主:', bid);
        this.notify('call_landlord', { bid: bid });
        this.disableCallLandlordButtons();
    },

    onPlayerCallLandlord: function(data) {
        console.log('玩家叫地主:', data);
        const playerIndex = data.playerIndex;
        const bid = data.bid;
        
        let actionText = '';
        if (bid === 0) {
            actionText = '不叫';
        } else {
            actionText = `叫${bid}分`;
        }
        
        this.showPlayerAction(playerIndex, actionText);
        Utils.showTips(`玩家${playerIndex}${actionText}`);
        
        if (playerIndex !== this.mySeatIndex) {
            const nextIndex = (playerIndex + 1) % 3;
            if (nextIndex === this.mySeatIndex && data.highestBid < 3) {
                this.enableCallLandlordButtons();
                Utils.showTips('轮到你叫地主了');
            }
        }
    },

    onLandlordSelected: function(data) {
        console.log('地主已确定:', data);
        this.landlordIndex = data.landlordIndex;
        this.landlordCards = data.landlordCards;
        this.baseMultiplier = data.baseMultiplier;
        
        this.hideCallLandlordPanel();
        this.showLandlordCards();
        this.updatePlayerRoles();
        Utils.updateMultiplierDisplay(this.baseMultiplier);
        Utils.showTips(`玩家${data.landlordIndex}是地主`);
    },

    showLandlordCards: function() {
        const container = document.getElementById('landlord-cards');
        if (!container || !this.landlordCards) return;
        
        container.innerHTML = '';
        this.landlordCards.forEach(card => {
            const cardEl = Utils.createCardElement(card, true);
            container.appendChild(cardEl);
        });
    },

    updatePlayerRoles: function() {
        const roles = [
            { el: document.getElementById('my-role'), index: this.mySeatIndex },
            { el: document.getElementById('left-role'), index: this.getLeftPlayerIndex() },
            { el: document.getElementById('right-role'), index: this.getRightPlayerIndex() }
        ];

        roles.forEach(({ el, index }) => {
            if (el) {
                el.classList.remove('landlord', 'farmer');
                if (index === this.landlordIndex) {
                    el.textContent = '地主';
                    el.classList.add('landlord');
                } else if (index >= 0) {
                    el.textContent = '农民';
                    el.classList.add('farmer');
                }
            }
        });
    },

    getLeftPlayerIndex: function() {
        return (this.mySeatIndex + 2) % 3;
    },

    getRightPlayerIndex: function() {
        return (this.mySeatIndex + 1) % 3;
    },

    onDoublePhaseStart: function(data) {
        console.log('加倍阶段开始:', data);
        this.gameState = 'double';
        this.showDoublePanel();
        Utils.showTips('请选择是否加倍');
    },

    showDoublePanel: function() {
        const panel = document.getElementById('double-panel');
        if (panel) {
            panel.classList.remove('hidden');
            const buttons = panel.querySelectorAll('button');
            buttons.forEach(btn => {
                btn.disabled = false;
            });
        }
    },

    hideDoublePanel: function() {
        const panel = document.getElementById('double-panel');
        if (panel) {
            panel.classList.add('hidden');
        }
    },

    double: function(multiplier) {
        console.log('选择加倍:', multiplier);
        this.myMultiplier = multiplier;
        this.notify('double', { multiplier: multiplier });
        this.hideDoublePanel();
    },

    onPlayerDouble: function(data) {
        console.log('玩家加倍:', data);
        const playerIndex = data.playerIndex;
        const multiplier = data.multiplier;
        
        let actionText = '';
        if (multiplier === 1) {
            actionText = '不加倍';
        } else {
            actionText = `${multiplier}倍`;
        }
        
        this.showPlayerAction(playerIndex, actionText);
        Utils.showTips(`玩家${playerIndex}选择${actionText}`);
    },

    onGameStart: function(data) {
        console.log('游戏开始:', data);
        this.gameState = 'playing';
        this.currentPlayerIndex = data.currentPlayerIndex;
        this.landlordIndex = data.landlordIndex;
        this.remainingCards = data.remainingCards || {};
        
        this.hideAllPanels();
        this.updateCurrentTurn();
        this.updateCardRecorder();
        this.updatePlayerRoles();
        
        Utils.showTips('游戏开始！');
    },

    hideAllPanels: function() {
        this.hideCallLandlordPanel();
        this.hideDoublePanel();
    },

    updateCurrentTurn: function() {
        if (this.currentPlayerIndex === this.mySeatIndex) {
            Utils.showTips('轮到你出牌了');
            this.showActionButtons();
        } else {
            Utils.showTips(`轮到玩家${this.currentPlayerIndex}`);
            this.hideActionButtons();
        }
    },

    showActionButtons: function() {
        const container = document.getElementById('action-buttons');
        if (!container) return;
        
        container.classList.remove('hidden');
        container.innerHTML = `
            <button class="btn btn-secondary" id="hint-btn">提示</button>
            <button class="btn btn-primary" id="pass-btn">不出</button>
            <button class="btn btn-success" id="play-btn">出牌</button>
        `;
        
        document.getElementById('play-btn').addEventListener('click', () => this.playCards());
        document.getElementById('pass-btn').addEventListener('click', () => this.pass());
        document.getElementById('hint-btn').addEventListener('click', () => this.showHint());
    },

    hideActionButtons: function() {
        const container = document.getElementById('action-buttons');
        if (container) {
            container.classList.add('hidden');
        }
    },

    showMyCards: function(cards) {
        const container = document.getElementById('my-cards');
        if (!container) return;
        
        this.myCards = [...cards];
        this.selectedCards = [];
        container.innerHTML = '';
        
        cards.forEach((card, index) => {
            const cardEl = Utils.createCardElement(card);
            cardEl.style.marginLeft = index === 0 ? '0' : '-30px';
            cardEl.style.zIndex = index;
            
            cardEl.addEventListener('click', () => {
                this.toggleCardSelection(cardEl, card);
            });
            
            container.appendChild(cardEl);
        });
    },

    toggleCardSelection: function(cardEl, card) {
        if (this.gameState !== 'playing' || this.currentPlayerIndex !== this.mySeatIndex) {
            return;
        }
        
        const index = this.selectedCards.findIndex(c => c.id === card.id);
        
        if (index >= 0) {
            this.selectedCards.splice(index, 1);
            cardEl.classList.remove('selected');
        } else {
            this.selectedCards.push(card);
            cardEl.classList.add('selected');
        }
    },

    playCards: function() {
        if (this.selectedCards.length === 0) {
            Utils.showTips('请选择要出的牌');
            return;
        }
        
        console.log('出牌:', this.selectedCards);
        this.request('play_cards', { cards: this.selectedCards }, (err, data) => {
            if (err) {
                Utils.showTips(err);
            } else {
                this.selectedCards = [];
                this.refreshMyCards();
            }
        });
    },

    pass: function() {
        console.log('不出');
        this.request('pass', {}, (err, data) => {
            if (err) {
                Utils.showTips(err);
            }
        });
    },

    showHint: function() {
        Utils.showTips('提示功能开发中...');
    },

    refreshMyCards: function() {
        const container = document.getElementById('my-cards');
        if (!container) return;
        
        container.innerHTML = '';
        this.myCards.forEach((card, index) => {
            const cardEl = Utils.createCardElement(card);
            cardEl.style.marginLeft = index === 0 ? '0' : '-30px';
            cardEl.style.zIndex = index;
            
            cardEl.addEventListener('click', () => {
                this.toggleCardSelection(cardEl, card);
            });
            
            container.appendChild(cardEl);
        });
    },

    onPlayerPlayCards: function(data) {
        console.log('玩家出牌:', data);
        this.showPlayedCards(data.playerIndex, data.cards);
        this.remainingCards = data.remainingCards || this.remainingCards;
        this.updateCardRecorder();
        
        if (data.playerIndex === this.mySeatIndex) {
            this.myCards = this.myCards.filter(c => 
                !data.cards.some(dc => dc.id === c.id)
            );
            this.refreshMyCards();
        }
    },

    showPlayedCards: function(playerIndex, cards) {
        let container;
        
        if (playerIndex === this.mySeatIndex) {
            container = document.getElementById('my-played');
        } else if (playerIndex === this.getLeftPlayerIndex()) {
            container = document.getElementById('left-played');
        } else if (playerIndex === this.getRightPlayerIndex()) {
            container = document.getElementById('right-played');
        }
        
        if (!container) return;
        
        container.innerHTML = '';
        cards.forEach(card => {
            const cardEl = Utils.createCardElement(card, true);
            container.appendChild(cardEl);
        });
        
        this.clearOtherPlayedCards(playerIndex);
    },

    clearOtherPlayedCards: function(currentPlayerIndex) {
        const areas = [
            { el: document.getElementById('left-played'), index: this.getLeftPlayerIndex() },
            { el: document.getElementById('right-played'), index: this.getRightPlayerIndex() },
            { el: document.getElementById('my-played'), index: this.mySeatIndex }
        ];
        
        areas.forEach(({ el, index }) => {
            if (el && index !== currentPlayerIndex) {
                el.innerHTML = '';
            }
        });
    },

    showPlayerAction: function(playerIndex, actionText) {
        let container;
        
        if (playerIndex === this.mySeatIndex) {
            container = document.getElementById('my-actions');
        } else if (playerIndex === this.getLeftPlayerIndex()) {
            container = document.getElementById('left-actions');
        } else if (playerIndex === this.getRightPlayerIndex()) {
            container = document.getElementById('right-actions');
        }
        
        if (container) {
            container.textContent = actionText;
            setTimeout(() => {
                if (container) container.textContent = '';
            }, 2000);
        }
    },

    onPlayerPass: function(data) {
        console.log('玩家不出:', data);
        this.showPlayerAction(data.playerIndex, '不出');
        Utils.showTips(`玩家${data.playerIndex}不出`);
    },

    onTurnChange: function(data) {
        console.log('回合变化:', data);
        this.currentPlayerIndex = data.currentPlayerIndex;
        this.updateCurrentTurn();
    },

    onPlayCardsError: function(data) {
        console.log('出牌错误:', data);
        Utils.showTips(data.err || '出牌错误');
    },

    updateCardRecorder: function() {
        this.updateCardRecorderDisplay();
    },

    updateCardRecorderDisplay: function() {
        const container = document.getElementById('card-recorder-content');
        if (!container) return;
        
        container.innerHTML = '';
        
        const cardOrder = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'];
        
        cardOrder.forEach(cardValue => {
            const count = this.remainingCards[cardValue] || 0;
            
            const item = document.createElement('div');
            item.className = 'card-recorder-item';
            if (count < 2 && count > 0) {
                item.classList.add('low-count');
            }
            
            item.innerHTML = `
                <span class="card-value">${cardValue}</span>
                <span class="card-count">${count}</span>
            `;
            
            container.appendChild(item);
        });
    },

    toggleCardRecorder: function() {
        const panel = document.getElementById('card-recorder-panel');
        if (panel) {
            panel.classList.toggle('hidden');
            if (!panel.classList.contains('hidden')) {
                this.updateCardRecorderDisplay();
            }
        }
    },

    onGameEnd: function(data) {
        console.log('游戏结束:', data);
        this.gameState = 'finished';
        this.showGameResult(data);
    },

    showGameResult: function(data) {
        const panel = document.getElementById('result-panel');
        const titleEl = document.getElementById('result-title');
        const contentEl = document.getElementById('result-content');
        
        if (!panel || !titleEl || !contentEl) return;
        
        const isLandlordWin = data.isLandlordWin;
        const amILandlord = this.landlordIndex === this.mySeatIndex;
        const IWin = (amILandlord && isLandlordWin) || (!amILandlord && !isLandlordWin);
        
        titleEl.className = '';
        titleEl.classList.add(IWin ? 'win' : 'lose');
        titleEl.textContent = IWin ? '恭喜获胜！' : '很遗憾，输了';
        
        contentEl.innerHTML = '';
        
        if (data.playerScores) {
            data.playerScores.forEach(ps => {
                const item = document.createElement('div');
                item.className = 'result-item';
                
                let playerName = `玩家${ps.playerIndex}`;
                if (ps.playerIndex === this.mySeatIndex) {
                    playerName = '我';
                }
                if (ps.isLandlord) {
                    playerName += ' (地主)';
                }
                
                const scoreClass = ps.score >= 0 ? 'positive' : 'negative';
                
                item.innerHTML = `
                    <span>${playerName}</span>
                    <span class="score ${scoreClass}">${Utils.formatScore(ps.score)}</span>
                `;
                
                contentEl.appendChild(item);
            });
        }
        
        panel.classList.remove('hidden');
    },

    returnToLobby: function() {
        const panel = document.getElementById('result-panel');
        if (panel) {
            panel.classList.add('hidden');
        }
        
        this.resetGameState();
        Utils.showScene('lobby-scene');
    },

    resetGameState: function() {
        this.mySeatIndex = -1;
        this.myCards = [];
        this.selectedCards = [];
        this.remainingCards = {};
        this.currentPlayerIndex = -1;
        this.landlordIndex = -1;
        this.baseMultiplier = 1;
        this.myMultiplier = 1;
        this.gameState = 'waiting';
        this.landlordCards = [];
        this.roomID = null;
        
        document.getElementById('room-info').classList.add('hidden');
    }
};
