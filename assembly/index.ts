// assembly/index.ts
// Minimalne jądro systemu operacyjnego w WebAssembly (AssemblyScript)
// Uruchamia się, wyświetla komunikat, implementuje prosty scheduler i syscall

// Pamięć: proste "RAM" jako tablica 64KB
const RAM_SIZE = 65536;
const ram = new Array<u8>(RAM_SIZE);

// Prosty kursor konsoli (współrzędne x,y i kolor)
let cursorX: u32 = 0;
let cursorY: u32 = 0;

// Kolory (VGA text mode style)
const VGA_WIDTH: u32 = 80;
const VGA_HEIGHT: u32 = 25;
const VGA_BUFFER = 0xB8000; // w naszej wirtualnej pamięci

// Prosty scheduler – tablica zadań (w realnym jądrze to PCB)
class Task {
  constructor(public name: string, public func: () => void, public priority: u32 = 0) {}
}

const tasks: Task[] = [];
let currentTask: i32 = -1;

// === Konsola tekstowa (symulowana) ===
function clearScreen(): void {
  for (let i: u32 = 0; i < VGA_WIDTH * VGA_HEIGHT * 2; i += 2) {
    store<u8>(VGA_BUFFER + i, 32);     // spacja
    store<u8>(VGA_BUFFER + i + 1, 0x07); // jasnoszary na czarnym
  }
  cursorX = 0;
  cursorY = 0;
}

function print(str: string): void {
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c === 10) { // \n
      cursorX = 0;
      cursorY++;
    } else if (c === 13) { // \r
      cursorX = 0;
    } else {
      const offset = (cursorY * VGA_WIDTH + cursorX) * 2;
      store<u8>(VGA_BUFFER + offset, c);
      store<u8>(VGA_BUFFER + offset + 1, 0x0F); // biały na czarnym
      cursorX++;
      if (cursorX >= VGA_WIDTH) {
        cursorX = 0;
        cursorY++;
      }
    }
    if (cursorY >= VGA_HEIGHT) {
      // Prosty scroll
      memory.copy(VGA_BUFFER, VGA_BUFFER + VGA_WIDTH * 2, (VGA_HEIGHT - 1) * VGA_WIDTH * 2);
      cursorY = VGA_HEIGHT - 1;
      // Wyczyść ostatni wiersz
      for (let x: u32 = 0; x < VGA_WIDTH; x++) {
        const offset = (cursorY * VGA_WIDTH + x) * 2;
        store<u8>(VGA_BUFFER + offset, 32);
        store<u8>(VGA_BUFFER + offset + 1, 0x07);
      }
      cursorX = 0;
    }
  }
}

// === Syscall ===
function syscall(id: u32, a: u32, b: u32, c: u32): u32 {
  if (id === 1) {
    // sys_write(string_ptr)
    const len = a;
    const ptr = b;
    const str = String.UTF8.decodeUnsafe(ptr, len);
    print(str);
    return 0;
  } else if (id === 42) {
    // sys_exit
    print("\n--- Jądro zatrzymane ---\n");
    // Nie możemy naprawdę wyjść w WASM, więc zapętlamy
    while (true) {}
  }
  return 0xDEADBEEF;
}

// Eksport syscall dla programów użytkownika
export function __syscall(id: u32, a: u32, b: u32, c: u32): u32 {
  return syscall(id, a, b, c);
}

// === Scheduler ===
function schedule(): void {
  if (tasks.length === 0) return;

  currentTask = (currentTask + 1) % tasks.length;
  tasks[currentTask].func();
}

// === Zadania systemu ===
function taskHello(): void {
  let counter: u32 = 0;
  counter++;
  print(`Witaj ze świata jądra! Licznik: ${counter.toString()}\n`);
}

function taskTime(): void {
  const now = Date.now();
  print(`Czas Unix: ${now.toString()}\n`);
}

// === Inicjalizacja jądra ===
export function kernel_init(): void {
  clearScreen();
  print(`
    ╔═══════════════════════════════════════╗
    ║   Minimalne jądro OS w WebAssembly    ║
    ║        TypeScript → WASM              ║
    ╚═══════════════════════════════════════╝

  Inicjalizacja systemu... OK
  Ładowanie sterowników... OK
  Uruchamianie init...\n\n`);

  // Dodaj zadania cykliczne
  tasks.push(new Task("hello", taskHello));
  tasks.push(new Task("time", taskTime));

  print("Jądro gotowe! Scheduler działa.\n");
}

// === Główna pętla jądra (wywoływana z JS co klatkę) ===
export function kernel_main_loop(): void {
  schedule();
}
