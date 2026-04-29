const Utils = {
    generateUniqueId: function() {
        return 'user_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    },

    getCardDisplay: function(card) {
        if (card.value === 'small_joker' || card.value === '小王') {
            return { value: '小', suit: '🃏', isJoker: true, color: 'black' };
        }
        if (card.value === 'big_joker' || card.value === '大王') {
            return { value: '大', suit: '🃏', isJoker: true, color: 'red' };
        }

        const suitMap = {
            'spade': { symbol: '♠', color: 'black' },
            'heart': { symbol: '♥', color: 'red' },
            'club': { symbol: '♣', color: 'black' },
            'diamond': { symbol: '♦', color: 'red' }
        };

        const suitInfo = suitMap[card.suit] || { symbol: '', color: 'black' };

        let displayValue = card.value;
        if (card.value === '10') {
            displayValue = '10';
        } else if (card.weight) {
            const w = card.weight;
            if (w >= 11 && w <= 14) {
                displayValue = ['J', 'Q', 'K', 'A'][w - 11];
            } else if (w === 15) {
                displayValue = '2';
            }
        }

        return {
            value: displayValue,
            suit: suitInfo.symbol,
            color: suitInfo.color,
            isJoker: false
        };
    },

    createCardElement: function(card, isSmall = false) {
        const display = this.getCardDisplay(card);
        const cardEl = document.createElement('div');
        cardEl.className = 'card';
        cardEl.dataset.cardId = card.id;
        cardEl.cardData = card;

        if (display.isJoker) {
            cardEl.classList.add(display.color === 'red' ? 'joker-red' : 'joker-black');
            cardEl.innerHTML = `
                <span class="card-corner top-left">${display.value}</span>
                <span class="card-value">${display.value}</span>
                <span class="card-suit">${display.suit}</span>
                <span class="card-corner bottom-right">${display.value}</span>
            `;
        } else {
            cardEl.classList.add(display.color);
            cardEl.innerHTML = `
                <span class="card-corner top-left">${display.value}<br>${display.suit}</span>
                <span class="card-value">${display.value}</span>
                <span class="card-suit">${display.suit}</span>
                <span class="card-corner bottom-right">${display.value}<br>${display.suit}</span>
            `;
        }

        if (isSmall) {
            cardEl.classList.add('small-card');
        }

        return cardEl;
    },

    createCardBackElement: function() {
        const cardEl = document.createElement('div');
        cardEl.className = 'card-back';
        return cardEl;
    },

    showScene: function(sceneId) {
        document.querySelectorAll('.scene').forEach(scene => {
            scene.classList.remove('active');
        });
        const targetScene = document.getElementById(sceneId);
        if (targetScene) {
            targetScene.classList.add('active');
        }
    },

    showTips: function(message) {
        const tipsEl = document.getElementById('game-tips');
        if (tipsEl) {
            tipsEl.textContent = message;
        }
        console.log('提示:', message);
    },

    updateMultiplierDisplay: function(multiplier) {
        const multiplierEl = document.getElementById('multiplier-info');
        if (multiplierEl) {
            multiplierEl.textContent = `倍数: ${multiplier}倍`;
        }
    },

    formatScore: function(score) {
        if (score >= 0) {
            return `+${score}`;
        }
        return `${score}`;
    }
};
