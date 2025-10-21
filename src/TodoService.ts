import { Context, Effect, Layer } from "effect"

export type Todo = {
  id: number
  text: string
  completed: boolean
}

export class TodoError extends Error {
  readonly _tag = "TodoError"
  constructor(message: string) {
    super(`TodoError: ${message}`)
    this.name = "TodoError"
  }

  static readonly NotFound = (id: number) => {
    return new TodoError(`Todo with id ${id} not found`)
  }
}

export class LocalStorageError extends Error {
  readonly _tag = "LocalStorageError"
  constructor(message: string) {
    super(`LocalStorageError: ${message}`)
    this.name = "LocalStorageError"
  }

  static readonly parseError = (error: unknown) => {
    if (error instanceof Error) {
      return new LocalStorageError(error.message)
    }
    return new LocalStorageError("Unknown error")
  }

  static readonly stringifyError = (error: unknown) => {
    if (error instanceof Error) {
      return new LocalStorageError(error.message)
    }
    return new LocalStorageError("Unknown error")
  }
}

export class LocalStorageService extends Context.Tag("LocalStorageService")<
  LocalStorageService,
  {
    getItem<T>(key: string): Effect.Effect<T | undefined, LocalStorageError>
    setItem<T>(key: string, value: T): Effect.Effect<void, LocalStorageError>
    removeItem(key: string): Effect.Effect<void, LocalStorageError>
  }
>() {}

export class TodoService extends Context.Tag("TodoService")<
  TodoService,
  {
    getAll: () => Effect.Effect<Array<Todo>, TodoError>
    add: (text: string) => Effect.Effect<Todo, TodoError>
    toggle: (id: number) => Effect.Effect<void, TodoError>
    remove: (id: number) => Effect.Effect<void, TodoError>
    update: (id: number, text: string) => Effect.Effect<void, TodoError>
  }
>() {}

export const localStorageServiceLive = LocalStorageService.of({
  getItem: <T>(key: string) =>
    Effect.try<T | undefined, LocalStorageError>({
      try: () => {
        const item = localStorage.getItem(key)
        if (!item) {
          return undefined
        }
        return JSON.parse(item) as T
      },
      catch: (error) => LocalStorageError.parseError(error)
    }),
  setItem: <T>(key: string, value: T) =>
    Effect.try<void, LocalStorageError>({
      try: () => {
        const stringifiedValue = JSON.stringify(value)
        localStorage.setItem(key, stringifiedValue)
      },
      catch: (error) => LocalStorageError.stringifyError(error)
    }),
  removeItem: (key: string) =>
    Effect.try<void, LocalStorageError>({
      try: () => localStorage.removeItem(key),
      catch: (error) => LocalStorageError.parseError(error)
    })
})

const TODO_STORAGE_KEY = "todos"

const todoServiceLive = Effect.gen(function* () {
  const localStorage = yield* LocalStorageService

  const getTodos = () =>
    localStorage.getItem<Array<Todo>>(TODO_STORAGE_KEY).pipe(
      Effect.map((todos) => todos || []),
      Effect.catchAll(() => Effect.succeed<Array<Todo>>([]))
    )

  const saveTodos = (todos: Array<Todo>) =>
    localStorage.setItem(TODO_STORAGE_KEY, todos).pipe(Effect.catchAll(() => Effect.succeed(void 0)))

  return TodoService.of({
    getAll: () => getTodos(),
    add: (text: string) =>
      Effect.gen(function* () {
        const todos = yield* getTodos()
        const newId = todos.length > 0 ? Math.max(...todos.map((t) => t.id)) + 1 : 1
        const newTodo: Todo = { id: newId, text, completed: false }
        yield* saveTodos([...todos, newTodo])
        return newTodo
      }),
    toggle: (id: number) =>
      Effect.gen(function* () {
        const todos = yield* getTodos()
        const updatedTodos = todos.map((todo) => (todo.id === id ? { ...todo, completed: !todo.completed } : todo))
        yield* saveTodos(updatedTodos)
      }),
    remove: (id: number) =>
      Effect.gen(function* () {
        const todos = yield* getTodos()
        const updatedTodos = todos.filter((todo) => todo.id !== id)
        yield* saveTodos(updatedTodos)
      }),
    update: (id: number, text: string) =>
      Effect.gen(function* () {
        const todos = yield* getTodos()
        const updatedTodos = todos.map((todo) => (todo.id === id ? { ...todo, text } : todo))
        yield* saveTodos(updatedTodos)
      })
  })
})

export const localStorageLayer = Layer.succeed(LocalStorageService, localStorageServiceLive)
export const todoServiceLayer = Layer.effect(TodoService, todoServiceLive.pipe(Effect.provide(localStorageLayer)))
