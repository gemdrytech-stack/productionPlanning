# GEM Production Planning – Create React App

## Key functions

- Project-wise production planning
- Clear task table with Planning Time, Execution Time and Delay Time
- Automatic delay calculation: Actual Finish minus Planned Finish
- Separate Gantt bars: blue = planning, green = execution, red = delay
- Delete planning rows, execution rows, or complete projects
- Add upcoming plans and activities
- Original Excel workbook information preserved
- Browser persistence with localStorage
- JSON backup export

## Run

```bash
npm install
npm start
```

## Production build

```bash
npm run build
```

## Important

Deleting a planning row does not automatically delete the corresponding actual execution row, and vice versa. Each delete action requires confirmation.

## Added controls
- Persistent Light/Dark theme toggle in the top action bar.
- Edit planned and actual dates directly from the Gantt chart by clicking a task pencil icon or a coloured task bar.
- Saving changes automatically recalculates duration, task status, project progress and delay.
