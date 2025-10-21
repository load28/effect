import { Effect } from "effect"
import { useState, useEffect } from "react"
import { Todo, TodoService, todoServiceLayer } from "./TodoService"
import "./App.css"

function App() {
  const [todos, setTodos] = useState<Array<Todo>>([])
  const [newTodoText, setNewTodoText] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingText, setEditingText] = useState("")

  const loadTodos = () => {
    const program = Effect.gen(function* () {
      const todoService = yield* TodoService
      return yield* todoService.getAll()
    })

    Effect.runPromise(program.pipe(Effect.provide(todoServiceLayer)))
      .then(setTodos)
      .catch(console.error)
  }

  useEffect(() => {
    loadTodos()
  }, [])

  const handleAddTodo = () => {
    if (!newTodoText.trim()) return

    const program = Effect.gen(function* () {
      const todoService = yield* TodoService
      yield* todoService.add(newTodoText)
      return yield* todoService.getAll()
    })

    Effect.runPromise(program.pipe(Effect.provide(todoServiceLayer)))
      .then((todos) => {
        setTodos(todos)
        setNewTodoText("")
      })
      .catch(console.error)
  }

  const handleToggle = (id: number) => {
    const program = Effect.gen(function* () {
      const todoService = yield* TodoService
      yield* todoService.toggle(id)
      return yield* todoService.getAll()
    })

    Effect.runPromise(program.pipe(Effect.provide(todoServiceLayer))).then(setTodos).catch(console.error)
  }

  const handleRemove = (id: number) => {
    const program = Effect.gen(function* () {
      const todoService = yield* TodoService
      yield* todoService.remove(id)
      return yield* todoService.getAll()
    })

    Effect.runPromise(program.pipe(Effect.provide(todoServiceLayer))).then(setTodos).catch(console.error)
  }

  const handleStartEdit = (todo: Todo) => {
    setEditingId(todo.id)
    setEditingText(todo.text)
  }

  const handleSaveEdit = (id: number) => {
    if (!editingText.trim()) return

    const program = Effect.gen(function* () {
      const todoService = yield* TodoService
      yield* todoService.update(id, editingText)
      return yield* todoService.getAll()
    })

    Effect.runPromise(program.pipe(Effect.provide(todoServiceLayer)))
      .then((todos) => {
        setTodos(todos)
        setEditingId(null)
        setEditingText("")
      })
      .catch(console.error)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditingText("")
  }

  return (
    <div className="app">
      <h1>Effect Todo App</h1>

      <div className="add-todo">
        <input
          type="text"
          value={newTodoText}
          onChange={(e) => setNewTodoText(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && handleAddTodo()}
          placeholder="What needs to be done?"
        />
        <button onClick={handleAddTodo}>Add</button>
      </div>

      <div className="todo-list">
        {todos.map((todo) => (
          <div key={todo.id} className={`todo-item ${todo.completed ? "completed" : ""}`}>
            {editingId === todo.id ? (
              <div className="editing">
                <input
                  type="text"
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleSaveEdit(todo.id)}
                />
                <button onClick={() => handleSaveEdit(todo.id)}>Save</button>
                <button onClick={handleCancelEdit}>Cancel</button>
              </div>
            ) : (
              <>
                <input type="checkbox" checked={todo.completed} onChange={() => handleToggle(todo.id)} />
                <span onDoubleClick={() => handleStartEdit(todo)}>{todo.text}</span>
                <button onClick={() => handleRemove(todo.id)}>Delete</button>
              </>
            )}
          </div>
        ))}
      </div>

      {todos.length > 0 && (
        <div className="stats">
          {todos.filter((t) => !t.completed).length} items left
        </div>
      )}
    </div>
  )
}

export default App
