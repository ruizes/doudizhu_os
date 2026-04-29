import global from './../global'

cc.Class({
    extends: cc.Component,

    properties: {
        myCardsNode: {
            default: null,
            type: cc.Node
        },
        leftCardsNode: {
            default: null,
            type: cc.Node
        },
        rightCardsNode: {
            default: null,
            type: cc.Node
        },
        landlordCardsNode: {
            default: null,
            type: cc.Node
        },
        callLandlordPanel: {
            default: null,
            type: cc.Node
        },
        doublePanel: {
            default: null,
            type: cc.Node
        },
        cardRecorderPanel: {
            default: null,
            type: cc.Node
        },
        playCardsPanel: {
            default: null,
            type: cc.Node
        },
        resultPanel: {
            default: null,
            type: cc.Node
        },
        cardPrefab: {
            default: null,
            type: cc.Prefab
        },
        tipsLabel: {
            default: null,
            type: cc.Label
        },
        currentTurnLabel: {
            default: null,
            type: cc.Label
        },
        multiplierLabel: {
            default: null,
            type: cc.Label
        }
    },

    onLoad () {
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
        this.playerData = [];
        
        global.socket.init();
        this.registerSocketEvents();
        global.socket.notifyGameSceneLoadEnd();
    },

    registerSocketEvents: function() {
        global.socket.onSycnData((data) => {
            console.log('同步数据' + JSON.stringify(data));
            if (data.seatIndex !== undefined) {
                this.mySeatIndex = data.seatIndex;
            }
            if (data.playerData) {
                this.playerData = data.playerData;
            }
        });

        global.socket.onCardsDealt((data) => {
            console.log('发牌完成', data);
            this.showTips('发牌完成，准备叫地主...');
        });

        global.socket.onCallLandlordStart((data) => {
            console.log('叫地主开始', data);
            this.gameState = 'call_landlord';
            this.showCallLandlordPanel(data);
        });

        global.socket.onPlayerCallLandlord((data) => {
            console.log('玩家叫地主', data);
            this.updateCallLandlordInfo(data);
        });

        global.socket.onLandlordSelected((data) => {
            console.log('地主已确定', data);
            this.landlordIndex = data.landlordIndex;
            this.landlordCards = data.landlordCards;
            this.baseMultiplier = data.baseMultiplier;
            this.showLandlordCards();
            this.updateMultiplierDisplay();
        });

        global.socket.onDoublePhaseStart((data) => {
            console.log('加倍阶段开始', data);
            this.gameState = 'double';
            this.showDoublePanel();
        });

        global.socket.onPlayerDouble((data) => {
            console.log('玩家加倍', data);
            this.updateDoubleInfo(data);
        });

        global.socket.onGameStart((data) => {
            console.log('游戏开始', data);
            this.gameState = 'playing';
            this.currentPlayerIndex = data.currentPlayerIndex;
            this.landlordIndex = data.landlordIndex;
            this.remainingCards = data.remainingCards || {};
            this.updateCurrentTurn();
            this.updateCardRecorder();
            this.hideAllPanels();
        });

        global.socket.onPlayerPlayCards((data) => {
            console.log('玩家出牌', data);
            this.showPlayedCards(data.playerIndex, data.cards);
            this.remainingCards = data.remainingCards || this.remainingCards;
            this.updateCardRecorder();
        });

        global.socket.onPlayerPass((data) => {
            console.log('玩家不出', data);
            this.showPlayerPass(data.playerIndex);
        });

        global.socket.onTurnChange((data) => {
            console.log('回合变化', data);
            this.currentPlayerIndex = data.currentPlayerIndex;
            this.updateCurrentTurn();
        });

        global.socket.onGameEnd((data) => {
            console.log('游戏结束', data);
            this.gameState = 'finished';
            this.showGameResult(data);
        });

        global.socket.onPlayCardsError((data) => {
            console.log('出牌错误', data);
            this.showTips(data.err || '出牌错误');
        });
    },

    showTips: function(message) {
        if (this.tipsLabel) {
            this.tipsLabel.string = message;
            this.tipsLabel.node.active = true;
        }
        console.log('提示:', message);
    },

    showCallLandlordPanel: function(data) {
        if (this.callLandlordPanel) {
            this.callLandlordPanel.active = true;
        }
        this.showTips('轮到叫地主，请选择是否叫地主');
        
        this.updateCurrentTurn();
        
        if (data.startIndex === this.mySeatIndex) {
            this.enableCallLandlordButtons();
        } else {
            this.disableCallLandlordButtons();
        }
    },

    enableCallLandlordButtons: function() {
        if (this.callLandlordPanel) {
            const buttons = this.callLandlordPanel.getComponentsInChildren(cc.Button);
            buttons.forEach(btn => {
                btn.interactable = true;
            });
        }
    },

    disableCallLandlordButtons: function() {
        if (this.callLandlordPanel) {
            const buttons = this.callLandlordPanel.getComponentsInChildren(cc.Button);
            buttons.forEach(btn => {
                btn.interactable = false;
            });
        }
    },

    updateCallLandlordInfo: function(data) {
        const playerIndex = data.playerIndex;
        const bid = data.bid;
        
        let actionText = '';
        if (bid === 0) {
            actionText = '不叫';
        } else {
            actionText = `叫${bid}分`;
        }
        
        this.showTips(`玩家${playerIndex}${actionText}`);
        
        if (data.playerIndex !== this.mySeatIndex) {
            const nextIndex = (data.playerIndex + 1) % 3;
            if (nextIndex === this.mySeatIndex && data.highestBid < 3) {
                this.enableCallLandlordButtons();
                this.showTips('轮到你叫地主了');
            }
        }
    },

    showLandlordCards: function() {
        if (this.landlordCardsNode && this.landlordCards.length > 0) {
            this.landlordCardsNode.removeAllChildren();
            this.landlordCards.forEach((card, index) => {
                const cardNode = this.createCardNode(card, index);
                cardNode.setScale(0.6);
                this.landlordCardsNode.addChild(cardNode);
            });
        }
        this.showTips(`玩家${this.landlordIndex}是地主`);
    },

    showDoublePanel: function() {
        if (this.doublePanel) {
            this.doublePanel.active = true;
        }
        this.showTips('请选择是否加倍');
    },

    updateDoubleInfo: function(data) {
        const playerIndex = data.playerIndex;
        const multiplier = data.multiplier;
        
        let actionText = '';
        if (multiplier === 1) {
            actionText = '不加倍';
        } else {
            actionText = `${multiplier}倍`;
        }
        
        this.showTips(`玩家${playerIndex}选择${actionText}`);
    },

    updateCurrentTurn: function() {
        if (this.currentTurnLabel) {
            if (this.currentPlayerIndex === this.mySeatIndex) {
                this.currentTurnLabel.string = '轮到你了';
                this.currentTurnLabel.node.color = cc.Color.YELLOW;
            } else {
                this.currentTurnLabel.string = `轮到玩家${this.currentPlayerIndex}`;
                this.currentTurnLabel.node.color = cc.Color.WHITE;
            }
        }
    },

    updateMultiplierDisplay: function() {
        if (this.multiplierLabel) {
            this.multiplierLabel.string = `倍数: ${this.baseMultiplier}倍`;
        }
    },

    updateCardRecorder: function() {
        if (!this.cardRecorderPanel) return;
        
        this.cardRecorderPanel.removeAllChildren();
        
        const cardOrder = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'];
        const cardWeights = {
            '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
            'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15, '小王': 16, '大王': 17
        };
        
        let xPos = -200;
        const spacing = 30;
        
        for (let cardValue of cardOrder) {
            const weight = cardWeights[cardValue];
            const count = this.remainingCards[cardValue] || 0;
            
            if (count > 0) {
                const labelNode = new cc.Node();
                const label = labelNode.addComponent(cc.Label);
                label.string = `${cardValue}:${count}`;
                label.fontSize = 16;
                labelNode.color = count < 2 ? cc.Color.RED : cc.Color.WHITE;
                labelNode.setPosition(xPos, 0);
                this.cardRecorderPanel.addChild(labelNode);
                xPos += spacing;
            }
        }
    },

    createCardNode: function(card, index) {
        const cardNode = cc.instantiate(this.cardPrefab);
        cardNode.cardData = card;
        cardNode.setPosition(index * 40, 0);
        return cardNode;
    },

    showMyCards: function(cards) {
        if (!this.myCardsNode || !cards) return;
        
        this.myCards = cards;
        this.myCardsNode.removeAllChildren();
        
        cards.forEach((card, index) => {
            const cardNode = this.createCardNode(card, index);
            cardNode.on(cc.Node.EventType.TOUCH_END, () => {
                this.onCardClick(cardNode);
            });
            this.myCardsNode.addChild(cardNode);
        });
    },

    onCardClick: function(cardNode) {
        if (this.gameState !== 'playing' || this.currentPlayerIndex !== this.mySeatIndex) {
            return;
        }
        
        const cardData = cardNode.cardData;
        const index = this.selectedCards.findIndex(c => c.id === cardData.id);
        
        if (index >= 0) {
            this.selectedCards.splice(index, 1);
            cardNode.y -= 20;
        } else {
            this.selectedCards.push(cardData);
            cardNode.y += 20;
        }
    },

    showPlayedCards: function(playerIndex, cards) {
        console.log(`玩家${playerIndex}出牌:`, cards);
    },

    showPlayerPass: function(playerIndex) {
        this.showTips(`玩家${playerIndex}不出`);
    },

    hideAllPanels: function() {
        if (this.callLandlordPanel) this.callLandlordPanel.active = false;
        if (this.doublePanel) this.doublePanel.active = false;
        if (this.resultPanel) this.resultPanel.active = false;
    },

    showGameResult: function(data) {
        if (this.resultPanel) {
            this.resultPanel.active = true;
        }
        
        const isLandlordWin = data.isLandlordWin;
        const resultText = isLandlordWin ? '地主获胜' : '农民获胜';
        
        this.showTips(`游戏结束 - ${resultText}`);
        console.log('游戏结果:', data);
    },

    onCallLandlordClick: function(event, customData) {
        const bid = parseInt(customData);
        console.log('叫地主:', bid);
        global.socket.callLandlord(bid);
        this.disableCallLandlordButtons();
    },

    onDoubleClick: function(event, customData) {
        const multiplier = parseInt(customData);
        console.log('加倍:', multiplier);
        this.myMultiplier = multiplier;
        global.socket.double(multiplier);
        if (this.doublePanel) {
            this.doublePanel.active = false;
        }
    },

    onPlayCardsClick: function() {
        if (this.selectedCards.length === 0) {
            this.showTips('请选择要出的牌');
            return;
        }
        
        console.log('出牌:', this.selectedCards);
        global.socket.playCards(this.selectedCards, (err, data) => {
            if (err) {
                this.showTips(err);
            } else {
                this.selectedCards = [];
                this.showMyCards(this.myCards.filter(c => 
                    !this.selectedCards.some(sc => sc.id === c.id)
                ));
            }
        });
    },

    onPassClick: function() {
        console.log('不出');
        global.socket.pass((err, data) => {
            if (err) {
                this.showTips(err);
            }
        });
    },

    onHintClick: function() {
        this.showTips('提示功能开发中...');
    },

    onCardRecorderToggle: function() {
        if (this.cardRecorderPanel) {
            this.cardRecorderPanel.active = !this.cardRecorderPanel.active;
        }
    },

    start () {
        this.hideAllPanels();
        this.showTips('等待其他玩家加入...');
    }
});
