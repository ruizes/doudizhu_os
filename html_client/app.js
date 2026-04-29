document.addEventListener('DOMContentLoaded', function() {
    Game.init();
    bindEvents();
});

function bindEvents() {
    document.getElementById('login-btn').addEventListener('click', function() {
        const nickname = document.getElementById('nickname-input').value.trim() || '玩家';
        if (!nickname) {
            alert('请输入昵称');
            return;
        }
        Game.login(nickname, function(err, data) {
            if (err) {
                alert('登录失败: ' + err);
            }
        });
    });

    document.getElementById('create-room-btn').addEventListener('click', function() {
        const turnCount = parseInt(document.getElementById('turn-count').value);
        const specialRule = parseInt(document.getElementById('special-rule').value);
        
        Game.createRoom({
            turnCount: turnCount,
            specialRule: specialRule
        });
    });

    document.getElementById('join-room-btn').addEventListener('click', function() {
        const roomID = document.getElementById('room-id-input').value.trim();
        if (!roomID) {
            alert('请输入房间号');
            return;
        }
        Game.joinRoom(roomID);
    });

    const callLandlordPanel = document.getElementById('call-landlord-panel');
    if (callLandlordPanel) {
        callLandlordPanel.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', function() {
                const bid = parseInt(this.dataset.bid);
                Game.callLandlord(bid);
            });
        });
    }

    const doublePanel = document.getElementById('double-panel');
    if (doublePanel) {
        doublePanel.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', function() {
                const multiplier = parseInt(this.dataset.multiplier);
                Game.double(multiplier);
            });
        });
    }

    document.getElementById('card-recorder-btn').addEventListener('click', function() {
        Game.toggleCardRecorder();
    });

    document.getElementById('restart-btn').addEventListener('click', function() {
        Game.returnToLobby();
    });

    const cardRecorderPanel = document.getElementById('card-recorder-panel');
    if (cardRecorderPanel) {
        cardRecorderPanel.addEventListener('click', function(e) {
            if (e.target === cardRecorderPanel || 
                e.target.tagName === 'H3') {
                cardRecorderPanel.classList.add('hidden');
            }
        });
    }

    Game.socket.on('connect', function() {
        console.log('Socket连接成功');
        Utils.showTips('已连接到服务器');
    });

    Game.socket.on('disconnect', function() {
        Utils.showTips('与服务器断开连接');
    });

    Game.socket.on('connect_error', function(err) {
        console.error('连接错误:', err);
        Utils.showTips('连接服务器失败，请确保服务器已启动');
    });
}
