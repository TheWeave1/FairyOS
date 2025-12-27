// assembly/index.ts
// Minimalne jądro systemu operacyjnego w WebAssembly (AssemblyScript)
// Uruchamia się, wyświetla komunikat, implementuje prosty scheduler i syscall

// Prosty kursor konsoli (współrzędne x,y i kolor)
let cursorX: u32 = 0;
let cursorY: u32 = 0;

// Kolory (VGA text mode style)
export const VGA_WIDTH: u32 = 80;
export const VGA_HEIGHT: u32 = 25;
export const VGA_BUFFER: usize = 4096; // w naszej wirtualnej pamięci

// === Scheduler statyczny (bez function pointers) ===

enum TaskId {
  HELLO = 0,
  TIME = 1
}

const taskList: TaskId[] = [
  TaskId.HELLO,
  TaskId.TIME
]

let currentTask: i32 = -1


// === Konsola tekstowa (symulowana) ===

// ── Funkcja do pojedynczego znaku ─────────────
function putc(c: u8): void {
  if (c == 10) { // \n
    cursorX = 0;
    cursorY++;
  } else if (c == 13) { // \r
    cursorX = 0;
  } else {
    // sprawdzamy granice
    if (cursorX >= VGA_WIDTH) {
      cursorX = 0;
      cursorY++;
    }
    if (cursorY >= VGA_HEIGHT) {
      // prosty scroll
      memory.copy(
        VGA_BUFFER,
        VGA_BUFFER + VGA_WIDTH * 2,
        (VGA_HEIGHT - 1) * VGA_WIDTH * 2
      );
      cursorY = VGA_HEIGHT - 1;
      // wyczyść ostatni wiersz
      for (let x: u32 = 0; x < VGA_WIDTH; x++) {
        const offset = VGA_BUFFER + (cursorY * VGA_WIDTH + x) * 2;
        store<u8>(offset, 32);       // spacja
        store<u8>(offset + 1, 0x07); // kolor jasnoszary
      }
    }

    const offset = VGA_BUFFER + (cursorY * VGA_WIDTH + cursorX) * 2;
    store<u8>(offset, c);       // znak
    store<u8>(offset + 1, 0x0F); // kolor biały
    cursorX++;
  }
}

// ── Funkcja do wypisywania stringa ───────────
export function print(str: string): void {
  for (let i = 0; i < str.length; i++) {
    putc(str.charCodeAt(i) as u8);
  }
}

// ── Funkcja do czyszczenia ekranu ───────────
export function clearScreen(): void {
  for (let y: u32 = 0; y < VGA_HEIGHT; y++) {
    for (let x: u32 = 0; x < VGA_WIDTH; x++) {
      const offset = VGA_BUFFER + (y * VGA_WIDTH + x) * 2;
      store<u8>(offset, 32);       // spacja
      store<u8>(offset + 1, 0x07); // kolor jasnoszary
    }
  }
  cursorX = 0;
  cursorY = 0;
}

// === Syscall ===
function syscall(id: u32, a: u32, b: u32, c: u32): u32 {
  if (id === 1) {
    // sys_write(string_ptr)
    const len = a;
    const ptr = b;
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
  currentTask = (currentTask + 1) % taskList.length

  switch (taskList[currentTask]) {
    case TaskId.HELLO:
      taskHello()
      break
    case TaskId.TIME:
      taskTime()
      break
  }
}


// === Zadania systemu ===
let helloCounter: u32 = 0;

function taskHello(): void {
  helloCounter++;
  print(`Witaj ze świata jądra! Licznik: ${helloCounter}\n`);
}

function taskTime(): void {
  const now = __syscall(2, 0, 0, 0);
  print(`Czas Unix: ${now.toString()}\n`);
}

// === Inicjalizacja jądra ===
export function kernel_init(): void {
  clearScreen()
  print("Kernel start\n")
  print("Scheduler statyczny uruchomiony\n")
}


// === Główna pętla jądra (wywoływana z JS co klatkę) ===
export function kernel_main_loop(): void {
  schedule();
}

