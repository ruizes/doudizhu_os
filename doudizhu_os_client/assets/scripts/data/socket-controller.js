import EventListener from './../utility/event-listener'
const SockerController = function () {
    let that = {};
    let _socket = undefined;
    let _callBackMap = {};
    let _callBackIndex = 1;
    let _event = EventListener({});

    that.init = function () {
        _socket = io(defines.serverUrl);
        _socket.on('notify', function (data) {
           console.log('notify = ' + JSON.stringify(data));
           let msg = data.msg;
           if (msg === 'syncData') {
               if (data.data && data.data.msg) {
                   _event.fire(data.data.msg, data.data.data);
               } else {
                   _event.fire(msg, data.data);
               }
           } else {
               _event.fire(msg, data.data);
           }
           let callBackIndex = data.callBackIndex;
           let cb = _callBackMap[callBackIndex];
           if (cb){
               console.log('回调');
               if (data.data.err){
                   cb(data.data.err);

               }else {
                   cb(null,data.data);

               }
           }
        });
    };

    const notify = function (msg,data) {
        console.log('callback index = ' + _callBackIndex);
        console.log('notify data = ' + JSON.stringify(data));
        _socket.emit('notify', {msg: msg,callBackIndex: _callBackIndex, data: data});
        _callBackIndex ++;
    };
    const request = function (msg, data, cb) {
        console.log('call back inde  = ' + _callBackIndex);
        _callBackMap[_callBackIndex] = cb;
        notify(msg, data);
    };

    that.login = function (unique, nickname, avatar, cb) {
        request('login', {uniqueID: unique, nickName: nickname, avatarUrl: avatar}, cb);
    };
    that.createRoom = function (data, cb) {
        console.log('createRoom = ' + JSON.stringify(data));
        request('create_room', data, cb);
    };

    that.joinRoom = function (roomID, cb) {
        request('join_room',{roomID: roomID},cb);
    };

    that.notifyGameSceneLoadEnd = function () {
        notify('gameSceneLoadEnd',{});
    };

    that.playerReady = function() {
        notify('player_ready', {});
    };

    that.callLandlord = function(bid) {
        notify('call_landlord', { bid: bid });
    };

    that.double = function(multiplier) {
        notify('double', { multiplier: multiplier });
    };

    that.playCards = function(cards, cb) {
        request('play_cards', { cards: cards }, cb);
    };

    that.pass = function(cb) {
        request('pass', {}, cb);
    };

    that.getGameInfo = function(cb) {
        request('get_game_info', {}, cb);
    };

    that.onInitPlayerInfo = function (cb) {
        _event.on('login', cb);
    };

    that.onSycnData = function (method) {
        _event.on('syncData', method);
    };

    that.onCreateRoomSuccess = function(cb) {
        _event.on('create_room', cb);
    };

    that.onJoinRoomSuccess = function(cb) {
        _event.on('join_room', cb);
    };

    that.onCardsDealt = function(cb) {
        _event.on('cards_dealt', cb);
    };

    that.onCallLandlordStart = function(cb) {
        _event.on('call_landlord_start', cb);
    };

    that.onPlayerCallLandlord = function(cb) {
        _event.on('player_call_landlord', cb);
    };

    that.onLandlordSelected = function(cb) {
        _event.on('landlord_selected', cb);
    };

    that.onDoublePhaseStart = function(cb) {
        _event.on('double_phase_start', cb);
    };

    that.onPlayerDouble = function(cb) {
        _event.on('player_double', cb);
    };

    that.onGameStart = function(cb) {
        _event.on('game_start', cb);
    };

    that.onPlayerPlayCards = function(cb) {
        _event.on('player_play_cards', cb);
    };

    that.onPlayerPass = function(cb) {
        _event.on('player_pass', cb);
    };

    that.onTurnChange = function(cb) {
        _event.on('turn_change', cb);
    };

    that.onGameEnd = function(cb) {
        _event.on('game_end', cb);
    };

    that.onPlayCardsError = function(cb) {
        _event.on('play_cards_error', cb);
    };

    return that;
};
export default SockerController;
