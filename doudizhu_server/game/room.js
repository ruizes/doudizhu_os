const roomConfig = require("./../create-room-config.json");
console.log('room config = ' + JSON.stringify(roomConfig));

const Card = {
    suits: ['spade', 'heart', 'club', 'diamond'],
    values: ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'],
    jokers: ['small_joker', 'big_joker'],
    
    createDeck: function() {
        let deck = [];
        let id = 1;
        for (let suit of this.suits) {
            for (let value of this.values) {
                deck.push({
                    id: id++,
                    suit: suit,
                    value: value,
                    weight: this.getWeight(value)
                });
            }
        }
        for (let joker of this.jokers) {
            deck.push({
                id: id++,
                suit: 'joker',
                value: joker,
                weight: joker === 'big_joker' ? 17 : 16
            });
        }
        return deck;
    },
    
    getWeight: function(value) {
        const weights = {
            '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
            'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15
        };
        return weights[value] || 0;
    },
    
    shuffle: function(deck) {
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        return deck;
    }
};

const CardType = {
    INVALID: 0,
    SINGLE: 1,
    PAIR: 2,
    TRIPLE: 3,
    TRIPLE_ONE: 4,
    TRIPLE_TWO: 5,
    STRAIGHT: 6,
    DOUBLE_STRAIGHT: 7,
    PLANE: 8,
    BOMB: 9,
    ROCKET: 10,
    
    getCardType: function(cards) {
        if (!cards || cards.length === 0) return this.INVALID;
        
        const sortedCards = [...cards].sort((a, b) => a.weight - b.weight);
        const weights = sortedCards.map(c => c.weight);
        const weightCounts = {};
        for (let w of weights) {
            weightCounts[w] = (weightCounts[w] || 0) + 1;
        }
        
        const uniqueWeights = Object.keys(weightCounts).map(Number).sort((a, b) => a - b);
        const counts = Object.values(weightCounts).sort((a, b) => a - b);
        
        if (cards.length === 2 && weights.includes(16) && weights.includes(17)) {
            return this.ROCKET;
        }
        
        if (cards.length === 1) {
            return this.SINGLE;
        }
        
        if (cards.length === 2 && counts[0] === 2) {
            return this.PAIR;
        }
        
        if (cards.length === 4 && counts[counts.length - 1] === 4) {
            return this.BOMB;
        }
        
        if (cards.length === 3 && counts[0] === 3) {
            return this.TRIPLE;
        }
        
        if (cards.length === 4) {
            if (counts[counts.length - 1] === 3 && counts[0] === 1) {
                return this.TRIPLE_ONE;
            }
        }
        
        if (cards.length === 5) {
            if (counts[counts.length - 1] === 3 && counts[counts.length - 2] === 2) {
                return this.TRIPLE_TWO;
            }
        }
        
        if (cards.length >= 5 && !weights.includes(15) && !weights.includes(16) && !weights.includes(17)) {
            let isStraight = true;
            for (let i = 1; i < uniqueWeights.length; i++) {
                if (uniqueWeights[i] - uniqueWeights[i-1] !== 1) {
                    isStraight = false;
                    break;
                }
            }
            if (isStraight && counts.every(c => c === 1)) {
                return this.STRAIGHT;
            }
        }
        
        if (cards.length >= 6 && cards.length % 2 === 0 && 
            !weights.includes(15) && !weights.includes(16) && !weights.includes(17)) {
            let isDoubleStraight = true;
            const pairCount = cards.length / 2;
            if (uniqueWeights.length === pairCount && counts.every(c => c === 2)) {
                for (let i = 1; i < uniqueWeights.length; i++) {
                    if (uniqueWeights[i] - uniqueWeights[i-1] !== 1) {
                        isDoubleStraight = false;
                        break;
                    }
                }
                if (isDoubleStraight) {
                    return this.DOUBLE_STRAIGHT;
                }
            }
        }
        
        return this.INVALID;
    },
    
    compareCards: function(prevCards, currentCards) {
        const prevType = this.getCardType(prevCards);
        const currentType = this.getCardType(currentCards);
        
        if (prevType === this.INVALID || currentType === this.INVALID) {
            return false;
        }
        
        if (currentType === this.ROCKET) {
            return true;
        }
        
        if (currentType === this.BOMB && prevType !== this.BOMB && prevType !== this.ROCKET) {
            return true;
        }
        
        if (currentType === prevType && prevCards.length === currentCards.length) {
            const prevSorted = [...prevCards].sort((a, b) => a.weight - b.weight);
            const currentSorted = [...currentCards].sort((a, b) => a.weight - b.weight);
            
            if (prevType === this.ROCKET) return false;
            
            if (prevType === this.BOMB) {
                return currentSorted[0].weight > prevSorted[0].weight;
            }
            
            const getMainWeight = (cards, type) => {
                const weightCounts = {};
                for (let c of cards) {
                    weightCounts[c.weight] = (weightCounts[c.weight] || 0) + 1;
                }
                
                if (type === this.TRIPLE_ONE || type === this.TRIPLE_TWO || type === this.TRIPLE) {
                    for (let [w, count] of Object.entries(weightCounts)) {
                        if (count === 3) return Number(w);
                    }
                }
                
                if (type === this.STRAIGHT || type === this.DOUBLE_STRAIGHT) {
                    return Math.max(...Object.keys(weightCounts).map(Number));
                }
                
                return Math.max(...cards.map(c => c.weight));
            };
            
            const prevMain = getMainWeight(prevSorted, prevType);
            const currentMain = getMainWeight(currentSorted, currentType);
            
            return currentMain > prevMain;
        }
        
        if (currentType === this.BOMB && prevType === this.BOMB && currentCards.length === prevCards.length) {
            const prevMax = Math.max(...prevCards.map(c => c.weight));
            const currentMax = Math.max(...currentCards.map(c => c.weight));
            return currentMax > prevMax;
        }
        
        return false;
    }
};

const Seat = function () {
    let that = {};
    that.getIndex = function (playerList) {
        let index = 0;
        for (let i = 0 ; i < playerList.length ; i ++){
            let player = playerList[i];
            if (player.seatIndex === index){
                index ++
            }else {
                return index;
            }
        }
        return index;
    };
    return that;
};

const GameState = {
    WAITING: 'waiting',
    DEALING: 'dealing',
    CALL_LANDLORD: 'call_landlord',
    DOUBLE: 'double',
    PLAYING: 'playing',
    FINISHED: 'finished'
};

const Room = function (roomID, resp) {
    let that = {};
    let _roomID = roomID;
    let _playerList = [];
    let _seatController = Seat(that);
    console.log('create room' + _roomID + 'resp = ' + JSON.stringify(resp));
    let _turnCount = roomConfig.turn_count[resp.turnCount].turn_count;
    let _needHouseCardCount = roomConfig.turn_count[resp.turnCount].need_house_card_count;
    let _kingBombRate = roomConfig.special_rule[resp.specialRule].king_bomb;
    let _normalBombRate = roomConfig.special_rule[resp.specialRule].normal_bomb;
    let _houseManager = undefined;
    
    let _gameState = GameState.WAITING;
    let _currentTurn = 0;
    let _deck = [];
    let _landlordCards = [];
    let _landlordIndex = -1;
    let _currentPlayerIndex = -1;
    let _lastPlayedCards = [];
    let _lastPlayerIndex = -1;
    let _passCount = 0;
    let _playedCardsHistory = [];
    let _remainingCards = {};
    
    let _callLandlordData = {
        currentIndex: 0,
        highestBidder: -1,
        highestBid: 0,
        bids: []
    };
    
    let _doubleData = {
        playerDoubles: {},
        baseMultiplier: 1
    };

    that.initRemainingCards = function() {
        _remainingCards = {};
        for (let i = 3; i <= 15; i++) {
            _remainingCards[i] = 4;
        }
        _remainingCards[16] = 1;
        _remainingCards[17] = 1;
    };

    that.updateRemainingCards = function(cards) {
        for (let card of cards) {
            if (_remainingCards[card.weight] !== undefined) {
                _remainingCards[card.weight]--;
            }
        }
    };

    that.getRemainingCardsInfo = function() {
        const info = {};
        const weightToValue = {
            3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
            11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: '小王', 17: '大王'
        };
        for (let [weight, count] of Object.entries(_remainingCards)) {
            if (count > 0) {
                info[weightToValue[weight] || weight] = count;
            }
        }
        return info;
    };

    that.dealCards = function() {
        _deck = Card.shuffle(Card.createDeck());
        _landlordCards = _deck.slice(51, 54);
        
        for (let i = 0; i < _playerList.length; i++) {
            const playerCards = _deck.slice(i * 17, (i + 1) * 17);
            playerCards.sort((a, b) => b.weight - a.weight);
            _playerList[i].cards = playerCards;
            _playerList[i].isLandlord = false;
            _playerList[i].isReady = true;
            _playerList[i].score = 0;
            _playerList[i].multiplier = 1;
            _playerList[i].hasDoubled = false;
        }
        
        that.initRemainingCards();
    };

    that.startCallLandlord = function() {
        _gameState = GameState.CALL_LANDLORD;
        _callLandlordData = {
            currentIndex: 0,
            highestBidder: -1,
            highestBid: 0,
            bids: []
        };
        _currentPlayerIndex = Math.floor(Math.random() * 3);
        _callLandlordData.currentIndex = _currentPlayerIndex;
        
        that.broadcast('call_landlord_start', {
            startIndex: _currentPlayerIndex,
            landlordCards: _landlordCards
        });
    };

    that.handleCallLandlord = function(player, bid) {
        if (_gameState !== GameState.CALL_LANDLORD) return;
        
        const playerIndex = _playerList.indexOf(player);
        if (playerIndex !== _callLandlordData.currentIndex) return;
        
        _callLandlordData.bids.push({
            playerIndex: playerIndex,
            bid: bid
        });
        
        if (bid > _callLandlordData.highestBid) {
            _callLandlordData.highestBid = bid;
            _callLandlordData.highestBidder = playerIndex;
        }
        
        that.broadcast('player_call_landlord', {
            playerIndex: playerIndex,
            bid: bid,
            highestBid: _callLandlordData.highestBid,
            highestBidder: _callLandlordData.highestBidder
        });
        
        if (bid === 3) {
            that.setLandlord(_callLandlordData.highestBidder);
            return;
        }
        
        const nextIndex = (_callLandlordData.currentIndex + 1) % 3;
        const firstBidder = _callLandlordData.bids[0]?.playerIndex;
        
        if (_callLandlordData.bids.length >= 3 || 
            (nextIndex === firstBidder && _callLandlordData.highestBid > 0)) {
            if (_callLandlordData.highestBidder >= 0) {
                that.setLandlord(_callLandlordData.highestBidder);
            } else {
                that.startCallLandlord();
            }
        } else {
            _callLandlordData.currentIndex = nextIndex;
        }
    };

    that.setLandlord = function(playerIndex) {
        _landlordIndex = playerIndex;
        const landlord = _playerList[playerIndex];
        landlord.isLandlord = true;
        landlord.cards = [...landlord.cards, ..._landlordCards];
        landlord.cards.sort((a, b) => b.weight - a.weight);
        
        _doubleData = {
            playerDoubles: {},
            baseMultiplier: _callLandlordData.highestBid
        };
        
        for (let i = 0; i < _playerList.length; i++) {
            _doubleData.playerDoubles[i] = 1;
        }
        
        _gameState = GameState.DOUBLE;
        _currentPlayerIndex = _landlordIndex;
        
        that.broadcast('landlord_selected', {
            landlordIndex: playerIndex,
            landlordCards: _landlordCards,
            baseMultiplier: _callLandlordData.highestBid
        });
        
        that.broadcast('double_phase_start', {
            landlordIndex: playerIndex
        });
    };

    that.handleDouble = function(player, multiplier) {
        if (_gameState !== GameState.DOUBLE) return;
        
        const playerIndex = _playerList.indexOf(player);
        if (playerIndex < 0) return;
        if (_playerList[playerIndex].hasDoubled) return;
        
        if (multiplier !== 1 && multiplier !== 2 && multiplier !== 4) {
            return;
        }
        
        _playerList[playerIndex].multiplier = multiplier;
        _playerList[playerIndex].hasDoubled = true;
        _doubleData.playerDoubles[playerIndex] = multiplier;
        
        that.broadcast('player_double', {
            playerIndex: playerIndex,
            multiplier: multiplier
        });
        
        let allDoubled = true;
        for (let p of _playerList) {
            if (!p.hasDoubled) {
                allDoubled = false;
                break;
            }
        }
        
        if (allDoubled) {
            that.startPlaying();
        }
    };

    that.startPlaying = function() {
        _gameState = GameState.PLAYING;
        _currentPlayerIndex = _landlordIndex;
        _lastPlayedCards = [];
        _lastPlayerIndex = -1;
        _passCount = 0;
        _playedCardsHistory = [];
        
        that.broadcast('game_start', {
            currentPlayerIndex: _currentPlayerIndex,
            landlordIndex: _landlordIndex,
            remainingCards: that.getRemainingCardsInfo()
        });
    };

    that.handlePlayCards = function(player, cards) {
        if (_gameState !== GameState.PLAYING) return { err: '游戏未开始' };
        
        const playerIndex = _playerList.indexOf(player);
        if (playerIndex !== _currentPlayerIndex) {
            return { err: '不是你的回合' };
        }
        
        if (cards.length === 0) {
            if (_lastPlayerIndex === playerIndex || _lastPlayedCards.length === 0) {
                return { err: '不能不出' };
            }
            
            _passCount++;
            that.broadcast('player_pass', {
                playerIndex: playerIndex
            });
            
            if (_passCount >= 2) {
                _lastPlayedCards = [];
                _lastPlayerIndex = -1;
                _passCount = 0;
            }
            
            _currentPlayerIndex = (_currentPlayerIndex + 1) % 3;
            that.broadcast('turn_change', {
                currentPlayerIndex: _currentPlayerIndex,
                lastPlayerIndex: _lastPlayerIndex
            });
            
            return { success: true };
        }
        
        const cardType = CardType.getCardType(cards);
        if (cardType === CardType.INVALID) {
            return { err: '无效的牌型' };
        }
        
        if (_lastPlayedCards.length > 0 && _lastPlayerIndex !== playerIndex) {
            if (!CardType.compareCards(_lastPlayedCards, cards)) {
                return { err: '牌型不符合或牌不够大' };
            }
        }
        
        const playerCards = _playerList[playerIndex].cards;
        const cardIds = cards.map(c => c.id);
        const validCards = playerCards.filter(c => cardIds.includes(c.id));
        
        if (validCards.length !== cards.length) {
            return { err: '你没有这些牌' };
        }
        
        _playerList[playerIndex].cards = playerCards.filter(c => !cardIds.includes(c.id));
        
        that.updateRemainingCards(cards);
        
        _lastPlayedCards = cards;
        _lastPlayerIndex = playerIndex;
        _passCount = 0;
        _playedCardsHistory.push({
            playerIndex: playerIndex,
            cards: cards,
            cardType: cardType
        });
        
        that.broadcast('player_play_cards', {
            playerIndex: playerIndex,
            cards: cards,
            cardType: cardType,
            remainingCards: that.getRemainingCardsInfo()
        });
        
        if (_playerList[playerIndex].cards.length === 0) {
            that.endGame(playerIndex);
            return { success: true, gameEnd: true };
        }
        
        _currentPlayerIndex = (_currentPlayerIndex + 1) % 3;
        that.broadcast('turn_change', {
            currentPlayerIndex: _currentPlayerIndex,
            lastPlayerIndex: _lastPlayerIndex
        });
        
        return { success: true };
    };

    that.endGame = function(winnerIndex) {
        _gameState = GameState.FINISHED;
        
        const isLandlordWin = _playerList[winnerIndex].isLandlord;
        const baseScore = 100;
        
        for (let i = 0; i < _playerList.length; i++) {
            const player = _playerList[i];
            const isLandlord = player.isLandlord;
            
            let winAmount = 0;
            if (isLandlordWin) {
                if (isLandlord) {
                    for (let j = 0; j < _playerList.length; j++) {
                        if (j !== i) {
                            const farmerMultiplier = _doubleData.playerDoubles[j] || 1;
                            winAmount += baseScore * _doubleData.baseMultiplier * farmerMultiplier;
                        }
                    }
                } else {
                    const landlordMultiplier = _doubleData.playerDoubles[_landlordIndex] || 1;
                    winAmount = -baseScore * _doubleData.baseMultiplier * landlordMultiplier;
                }
            } else {
                if (isLandlord) {
                    for (let j = 0; j < _playerList.length; j++) {
                        if (j !== i) {
                            const farmerMultiplier = _doubleData.playerDoubles[j] || 1;
                            winAmount -= baseScore * _doubleData.baseMultiplier * farmerMultiplier;
                        }
                    }
                } else {
                    const landlordMultiplier = _doubleData.playerDoubles[_landlordIndex] || 1;
                    winAmount = baseScore * _doubleData.baseMultiplier * landlordMultiplier;
                }
            }
            
            player.score = winAmount;
        }
        
        const gameResult = {
            winnerIndex: winnerIndex,
            isLandlordWin: isLandlordWin,
            landlordIndex: _landlordIndex,
            baseMultiplier: _doubleData.baseMultiplier,
            playerScores: _playerList.map((p, i) => ({
                playerIndex: i,
                score: p.score,
                multiplier: _doubleData.playerDoubles[i] || 1,
                isLandlord: p.isLandlord
            }))
        };
        
        that.broadcast('game_end', gameResult);
    };

    that.broadcast = function(msg, data) {
        for (let player of _playerList) {
            if (player.sendSyncData) {
                player.sendSyncData({ msg: msg, data: data }, 0);
            }
        }
    };

    that.getGameInfo = function(playerIndex) {
        const player = _playerList[playerIndex];
        return {
            roomID: _roomID,
            gameState: _gameState,
            playerIndex: playerIndex,
            landlordIndex: _landlordIndex,
            currentPlayerIndex: _currentPlayerIndex,
            myCards: player ? player.cards : [],
            otherPlayersCardsCount: _playerList.map((p, i) => ({
                playerIndex: i,
                cardCount: p.cards ? p.cards.length : 0,
                isLandlord: p.isLandlord,
                multiplier: p.multiplier || 1,
                hasDoubled: p.hasDoubled || false
            })),
            lastPlayedCards: _lastPlayedCards,
            lastPlayerIndex: _lastPlayerIndex,
            remainingCards: that.getRemainingCardsInfo(),
            baseMultiplier: _doubleData.baseMultiplier,
            callLandlordData: _callLandlordData
        };
    };

    that.joinPlayer = function (player, cb) {
        console.log('room join player');
        resp.roomID = _roomID;
        if (cb) {
            cb(null, {resp: resp, room: that});
        }
        if (_playerList.length === 0) {
            _houseManager = player;
        }
        _playerList.push(player);

        let index = _seatController.getIndex(_playerList);
        console.log('get index = ' + index);
        player.seatIndex = index;
        player.cards = [];
        player.isLandlord = false;
        player.isReady = false;
        player.score = 0;
        player.multiplier = 1;
        player.hasDoubled = false;
    };

    that.playerGameSceneLoadEnd = function (player, callBackIndex) {
        let playerData = [];
        for (let i = 0 ; i < _playerList.length ; i ++){
            playerData.push({
                nickName: _playerList[i].nickName,
                seatIndex: _playerList[i].seatIndex,
                avatarUrl: _playerList[i].avatarUrl
            });
        }

        player.sendSyncData({
            seatIndex: player.seatIndex,
            playerData: playerData
        }, callBackIndex);

        if (_playerList.length >= 3 && _gameState === GameState.WAITING) {
            for (let p of _playerList) {
                p.isReady = true;
            }
            setTimeout(() => {
                that.dealCards();
                that.broadcast('cards_dealt', {
                    playersCards: _playerList.map((p, i) => ({
                        playerIndex: i,
                        cardCount: p.cards.length
                    }))
                });
                setTimeout(() => {
                    that.startCallLandlord();
                }, 1000);
            }, 1000);
        }
    };

    that.playerReady = function(player) {
        player.isReady = true;
        
        let allReady = true;
        for (let p of _playerList) {
            if (!p.isReady) {
                allReady = false;
                break;
            }
        }
        
        if (allReady && _playerList.length >= 3 && _gameState === GameState.WAITING) {
            that.dealCards();
            that.broadcast('cards_dealt', {
                playersCards: _playerList.map((p, i) => ({
                    playerIndex: i,
                    cardCount: p.cards.length
                }))
            });
            setTimeout(() => {
                that.startCallLandlord();
            }, 1000);
        }
    };

    that.playerOffLine = function (player) {
        for (let i = 0 ; i < _playerList.length ; i ++){
            if (_playerList[i].uid === player.uid){
                _playerList.splice(i, 1);
            }
        }
    };

    that.getPlayerBySeatIndex = function(seatIndex) {
        for (let player of _playerList) {
            if (player.seatIndex === seatIndex) {
                return player;
            }
        }
        return null;
    };

    Object.defineProperty(that, 'roomID', {
        get: function () {
            return _roomID
        }
    });
    Object.defineProperty(that, 'players', {
        get: function () {
            return _playerList;
        }
    });
    Object.defineProperty(that, 'gameState', {
        get: function () {
            return _gameState;
        }
    });

    return that;
};
module.exports = Room;
