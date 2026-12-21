CREATE TABLE IF NOT EXISTS Users (
    User_ID INTEGER PRIMARY KEY,
    Username TEXT UNIQUE NOT NULL,
    Password TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS Traffic_Data (
    Traffic_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    User_ID INTEGER REFERENCES Users(User_ID),
    North_Vehicles INTEGER NOT NULL CHECK(North_Vehicles>=0),
    South_Vehicles INTEGER NOT NULL CHECK(South_Vehicles>=0),
    East_Vehicles INTEGER NOT NULL CHECK(East_Vehicles>=0),
    West_Vehicles INTEGER NOT NULL CHECK(West_Vehicles>=0),
    Date_Time TEXT NOT NULL,
    Configuration TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS Signal_Timings (
    Timing_ID INTEGER PRIMARY KEY,
    Traffic_ID INTEGER UNIQUE NOT NULL REFERENCES Traffic_Data ON DELETE CASCADE,
    North_South_Green_Time INTEGER NOT NULL,
    East_West_Green_Time INTEGER NOT NULL,
    Yellow_Time INTEGER NOT NULL,
    Cycle_Time INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS Simulation_Results (
    Result_ID INTEGER PRIMARY KEY,
    Traffic_ID INTEGER UNIQUE NOT NULL REFERENCES Traffic_Data ON DELETE CASCADE,
    Total_Waiting_Time REAL NOT NULL,
    Average_Waiting_Time REAL NOT NULL,
    Maximum_Queue_Length INTEGER NOT NULL,
    Throughput INTEGER NOT NULL,
    Optimization_Status TEXT NOT NULL,
    Snapshot BLOB NOT NULL
);
