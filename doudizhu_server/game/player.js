const gameController = require('./game-controller');
const defines = require('./../defines');
console.log('defines = ' + JSON.stringify(defines));
const Player = function (socket, data) {
    let that = {};
    let _socket = socket;
    let _uid = data.uid;
    let _nickName = data.nickName;
    let _avatarUrl = data.avatarUrl;
    let _houseCardCount = data.houseCardCount;
    let _room = undefined;
    let _seatIndex = 0;
    let _cards = [];
    let _isLandlord = false;
    let _isReady = false;
    let _score = 0;
    let _multiplier = 1;
    let _hasDoubled = false;

    const notify = function (msg, index, data,) {
        _socket.emit('notify', {msg: msg, callBackIndex: index, data: data});
    };

    _socket.on('disconnect', function () {
       console.log('玩家掉线');
       if (_room){
           _room.playerOffLine(that);
       }

    });

    notify('login', data.callBackIndex, {
        uid: _uid,
        nickName: _nickName,
        avatarUrl: _avatarUrl,
        houseCardCount: _houseCardCount
    });
    _socket.on('notify', function (res) {
        let msg = res.msg;
        let callBackIndex = res.callBackIndex;
        let data = res.data;
        console.log('data = ' + JSON.stringify(data));
        switch (msg) {
            case 'create_room':
                console.log('创建房间');
                gameController.createRoom(data, function (err, resp) {
                    if (err) {
                        console.log('create room err = ' + err);
                    } else {
                        notify('create_room', callBackIndex, {roomID: resp});
                    }
                });

                break;
            case 'join_room':
                gameController.joinRoom(data.roomID, that, function (err, resp) {

                    console.log('join room ');

                    let roomInfo = {};
                    if (err){

                    }else {
                        roomInfo = resp.resp;
                        _room = resp.room;
                    }
                    notify('join_room', callBackIndex, {err: err, data: roomInfo});
                });
                break;
            case 'gameSceneLoadEnd':
                console.log('player gamescene load end');
                if (_room){
                    _room.playerGameSceneLoadEnd(that, callBackIndex);
                }

                break;
            case 'player_ready':
                console.log('player ready');
                if (_room) {
                    _room.playerReady(that);
                }
                break;
            case 'call_landlord':
                console.log('call landlord: ' + JSON.stringify(data));
                if (_room) {
                    _room.handleCallLandlord(that, data.bid);
                }
                break;
            case 'double':
                console.log('double: ' + JSON.stringify(data));
                if (_room) {
                    _room.handleDouble(that, data.multiplier);
                }
                break;
            case 'play_cards':
                console.log('play cards: ' + JSON.stringify(data));
                if (_room) {
                    const result = _room.handlePlayCards(that, data.cards || []);
                    if (result && result.err) {
                        notify('play_cards_error', callBackIndex, { err: result.err });
                    }
                }
                break;
            case 'pass':
                console.log('player pass');
                if (_room) {
                    const result = _room.handlePlayCards(that, []);
                    if (result && result.err) {
                        notify('play_cards_error', callBackIndex, { err: result.err });
                    }
                }
                break;
            case 'get_game_info':
                console.log('get game info');
                if (_room) {
                    const gameInfo = _room.getGameInfo(_seatIndex);
                    notify('game_info', callBackIndex, gameInfo);
                }
                break;
            default:
                break;
        }
    });

    that.sendSyncData = function (data, callBackIndex) {
        console.log('data = ' + JSON.stringify(data));
        notify('syncData',callBackIndex, data);
    };

    const setDefineProperty = function (property, type, value) {
          switch (type){
              case defines.get:
                  Object.defineProperty(that, property, {
                      get: function () {
                          return value;
                      }
                  });

                  break;
              case defines.set:
                  Object.defineProperty(that, property, {
                      set: function (val) {
                          value = val;
                      }
                  });
                  break;
              case defines.both:
                  Object.defineProperty(that,property, {
                      get: function () {
                          return value;
                      },
                      set: function (val) {
                          value = val;
                      }
                  });
                  break;
              default:
                  break;
          }
    };
    
    setDefineProperty('seatIndex',defines.both, _seatIndex);
    setDefineProperty('nickName', defines.get, _nickName);
    setDefineProperty('avatarUrl', defines.get, _avatarUrl);
    setDefineProperty('uid', defines.get, _uid);
    setDefineProperty('cards', defines.both, _cards);
    setDefineProperty('isLandlord', defines.both, _isLandlord);
    setDefineProperty('isReady', defines.both, _isReady);
    setDefineProperty('score', defines.both, _score);
    setDefineProperty('multiplier', defines.both, _multiplier);
    setDefineProperty('hasDoubled', defines.both, _hasDoubled);

    return that;
};
let _playerList = [];
exports.createPlayer = function (socket, data) {
    console.log('create player = ' + JSON.stringify(data));
    let player = Player(socket, data);
    _playerList.push(player);
};
