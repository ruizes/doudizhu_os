const CONFIG = {
    SERVER_URL: 'http://localhost:8080',
    CARD_VALUES: ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'],
    CARD_WEIGHTS: {
        '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
        'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15, 'small_joker': 16, 'big_joker': 17
    },
    WEIGHT_TO_VALUE: {
        3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
        11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: '小王', 17: '大王'
    }
};

const GAME_STATE = {
    WAITING: 'waiting',
    DEALING: 'dealing',
    CALL_LANDLORD: 'call_landlord',
    DOUBLE: 'double',
    PLAYING: 'playing',
    FINISHED: 'finished'
};

const CARD_TYPE = {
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
    ROCKET: 10
};
