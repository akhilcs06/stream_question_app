const GameEngine = require('../src/gameEngine');

// Mock IO and DB
const mockIo = {
    emit: jest.fn()
};
const mockDb = {
    updateScore: jest.fn().mockResolvedValue(true),
    getLeaderboard: jest.fn().mockResolvedValue([])
};

describe('GameEngine Logic', () => {
    let engine;

    beforeEach(() => {
        engine = new GameEngine(mockIo, mockDb);
        jest.clearAllMocks();
    });

    test('Normalization should handle whitespace, case, and punctuation', () => {
        expect(engine.normalizeAnswer("  Hello World! ")).toBe("hello world");
        expect(engine.normalizeAnswer("Answer!!!")).toBe("answer");
        expect(engine.normalizeAnswer("CAPS LOCK")).toBe("caps lock");
    });

    test('Exact match should work', () => {
        engine.startQuestion({ id: '1', question: 'Q', answer: 'Paris', durationSeconds: 10 });

        // Correct answer
        engine.checkAnswer({ id: 'u1', name: 'User1' }, 'Paris');
        expect(mockIo.emit).toHaveBeenCalledWith('correctAnswer', expect.any(Object));
        expect(mockDb.updateScore).toHaveBeenCalled();

        // Incorrect ANSWER
        jest.clearAllMocks();
        engine.checkAnswer({ id: 'u2', name: 'User2' }, 'London');
        expect(mockIo.emit).not.toHaveBeenCalledWith('correctAnswer', expect.any(Object));
    });

    test('Fuzzy match should work', () => {
        engine.startQuestion({ id: '2', question: 'Q', answer: 'Elephant', durationSeconds: 10, fuzzyThreshold: 0.8 });

        // "Elephnt" (missing 'a') -> distance 1. Len 8. Similarity 7/8 = 0.875 > 0.8
        engine.checkAnswer({ id: 'u3', name: 'User3' }, 'Elephnt');
        expect(mockIo.emit).toHaveBeenCalledWith('correctAnswer', expect.any(Object));
    });

    test('Duplicate answers from same user should be ignored', () => {
        engine.startQuestion({ id: '1', question: 'Q', answer: 'Paris', durationSeconds: 10 });

        engine.checkAnswer({ id: 'u1', name: 'User1' }, 'Paris');
        expect(mockDb.updateScore).toHaveBeenCalledTimes(1);

        engine.checkAnswer({ id: 'u1', name: 'User1' }, 'Paris');
        expect(mockDb.updateScore).toHaveBeenCalledTimes(1); // Still 1
    });

    test('Option Key matching should work', () => {
        // Paris is at index 1 -> Option B, or 2
        engine.startQuestion({
            id: '3',
            question: 'Q',
            answer: 'Paris',
            options: ['London', 'Paris', 'Berlin', 'Madrid'],
            durationSeconds: 10
        });

        // 1. Check with 'B'
        engine.checkAnswer({ id: 'u1', name: 'User1' }, 'B');
        expect(mockIo.emit).toHaveBeenCalledWith('correctAnswer', expect.objectContaining({ user: 'User1' }));

        // 2. Check with 'b' (lowercase)
        engine.checkAnswer({ id: 'u2', name: 'User2' }, 'b');
        expect(mockIo.emit).toHaveBeenCalledWith('correctAnswer', expect.objectContaining({ user: 'User2' }));

        // 3. Check with '2' (number)
        engine.checkAnswer({ id: 'u3', name: 'User3' }, '2');
        expect(mockIo.emit).toHaveBeenCalledWith('correctAnswer', expect.objectContaining({ user: 'User3' }));

        // 4. Incorrect Option
        jest.clearAllMocks();
        engine.checkAnswer({ id: 'u4', name: 'User4' }, 'A'); // London
        expect(mockIo.emit).not.toHaveBeenCalledWith('correctAnswer', expect.any(Object));
    });
});
