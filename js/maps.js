/**
 * Farland Chronicle - Map & Stage Configurations
 */

const TERRAIN_TYPES = {
    GRASS: { id: 'grass', name: '초원', moveCost: 1, color: '#2d6a4f', elevColor: '#1b4332', obstacle: false },
    ROAD: { id: 'road', name: '도로', moveCost: 1, color: '#8c7853', elevColor: '#5c4d32', obstacle: false },
    WALL: { id: 'wall', name: '장벽', moveCost: 99, color: '#4a4e69', elevColor: '#22223b', obstacle: true },
    WATER: { id: 'water', name: '냇가', moveCost: 2, color: '#0077b6', elevColor: '#03045e', obstacle: false },
    ALTAR: { id: 'altar', name: '제단', moveCost: 1, color: '#d3d3d3', elevColor: '#a9a9a9', obstacle: false }
};

const STAGES = [
    // Stage 1: Encounter in the Forest (초원에서의 조우)
    {
        id: 1,
        name: "숲 속의 조우",
        objective: "모든 적을 격퇴하라!",
        width: 9,
        height: 9,
        // Layout grid using terrain keys. Elevation layer creates a nice 3D feel.
        // G = Grass, R = Road, W = Wall, S = Water
        grid: [
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G'],
            ['G', 'G', 'W', 'G', 'G', 'R', 'G', 'G', 'G'],
            ['G', 'G', 'W', 'G', 'G', 'R', 'G', 'W', 'G'],
            ['G', 'G', 'G', 'G', 'S', 'R', 'S', 'G', 'G'],
            ['R', 'R', 'R', 'R', 'S', 'R', 'S', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'S', 'R', 'S', 'G', 'G'],
            ['G', 'W', 'G', 'G', 'G', 'R', 'G', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G']
        ],
        // Height layer: creates isometric elevation offsets
        heights: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 1, 0, 0, 0, 0, 0, 0],
            [0, 0, 1, 0, 0, 0, 0, 1, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0]
        ],
        // Player Starting Positions
        playerSpawns: [
            { x: 1, y: 7 }, // Alen
            { x: 1, y: 8 }, // Karin
            { x: 2, y: 7 }  // Siren
        ],
        // Enemy Configurations
        enemies: [
            { type: 'Goblin', name: '고블린 A', x: 6, y: 1, lv: 1 },
            { type: 'Goblin', name: '고블린 B', x: 7, y: 3, lv: 1 },
            { type: 'Goblin', name: '고블린 C', x: 5, y: 5, lv: 2 }
        ]
    },
    // Stage 2: The Ancient Altar (고대의 제단)
    {
        id: 2,
        name: "고대의 제단",
        objective: "마왕의 심복 고렘과 마법사를 처단하라!",
        width: 11,
        height: 11,
        grid: [
            ['G', 'G', 'W', 'W', 'W', 'W', 'W', 'W', 'W', 'G', 'G'],
            ['G', 'G', 'W', 'A', 'A', 'A', 'A', 'A', 'W', 'G', 'G'],
            ['G', 'G', 'W', 'A', 'A', 'A', 'A', 'A', 'W', 'G', 'G'],
            ['G', 'G', 'W', 'A', 'A', 'A', 'A', 'A', 'W', 'G', 'G'],
            ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
            ['G', 'G', 'S', 'S', 'G', 'R', 'G', 'S', 'S', 'G', 'G'],
            ['G', 'G', 'S', 'S', 'G', 'R', 'G', 'S', 'S', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G', 'G', 'G'],
            ['G', 'G', 'G', 'G', 'G', 'R', 'G', 'G', 'G', 'G', 'G']
        ],
        heights: [
            [0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
            [0, 0, 1, 2, 2, 2, 2, 2, 1, 0, 0],
            [0, 0, 1, 2, 2, 3, 2, 2, 1, 0, 0],
            [0, 0, 1, 2, 2, 2, 2, 2, 1, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
        ],
        playerSpawns: [
            { x: 5, y: 10 }, // Alen
            { x: 4, y: 9 },  // Karin
            { x: 6, y: 9 }   // Siren
        ],
        enemies: [
            { type: 'Goblin', name: '호위 고블린 A', x: 2, y: 4, lv: 2 },
            { type: 'Goblin', name: '호위 고블린 B', x: 8, y: 4, lv: 2 },
            { type: 'DarkSorcerer', name: '어둠의 소서러', x: 3, y: 2, lv: 2 },
            { type: 'Golem', name: '수호 고렘 (BOSS)', x: 5, y: 2, lv: 3 }
        ]
    }
];

class GameMap {
    constructor(stageIndex = 0) {
        this.stageData = STAGES[stageIndex];
        this.width = this.stageData.width;
        this.height = this.stageData.height;
        this.grid = [];
        this.loadStage();
    }

    loadStage() {
        this.grid = [];
        for (let y = 0; y < this.height; y++) {
            this.grid[y] = [];
            for (let x = 0; x < this.width; x++) {
                const char = this.stageData.grid[y][x];
                let terrainInfo = TERRAIN_TYPES.GRASS;
                
                if (char === 'R') terrainInfo = TERRAIN_TYPES.ROAD;
                else if (char === 'W') terrainInfo = TERRAIN_TYPES.WALL;
                else if (char === 'S') terrainInfo = TERRAIN_TYPES.WATER;
                else if (char === 'A') terrainInfo = TERRAIN_TYPES.ALTAR;

                this.grid[y][x] = {
                    x,
                    y,
                    terrain: terrainInfo,
                    height: this.stageData.heights[y][x] || 0
                };
            }
        }
    }

    getTile(x, y) {
        if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            return this.grid[y][x];
        }
        return null;
    }

    isObstacle(x, y) {
        const tile = this.getTile(x, y);
        return !tile || tile.terrain.obstacle;
    }

    getMoveCost(x, y) {
        const tile = this.getTile(x, y);
        if (!tile) return 99;
        return tile.terrain.moveCost;
    }
}
