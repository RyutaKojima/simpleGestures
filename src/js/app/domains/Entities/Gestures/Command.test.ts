import Command from './Command';

describe('Command', () => {
  let command: Command;

  beforeEach(() => {
    command = new Command();
  });

  it('should add command and ignore consecutive duplicates', () => {
    command.add('R');
    expect(command.rawString).toBe('R');

    command.add('R');
    command.add('D');
    expect(command.rawString).toBe('RD');

    command.clear();
    expect(command.rawString).toBe('');
  });

  it('should handle COMMAND_MAX_LENGTH correctly', () => {
    for (let i = 0; i < 20; i++) {
      command.add(i % 2 === 0 ? 'R' : 'D');
    }
    expect(command.rawString).toBe('--------------');
    expect(command.displayString).toBe('--------------');
  });

  it('should convert raw string to display arrows', () => {
    command.add('U');
    command.add('D');
    command.add('L');
    command.add('R');
    expect(command.displayString).toBe('↑↓←→');
    command.clear();
    expect(command.displayString).toBe('');
    expect(Command.replaceCommandToDisplay('')).toBe('');
  });

  it('should validate command strings with only R, D, L, U characters', () => {
    expect(Command.isValidCommand('')).toBe(true);
    expect(Command.isValidCommand('RDLU')).toBe(true);
    expect(Command.isValidCommand('DR')).toBe(true);
    expect(Command.isValidCommand('RD'.repeat(7))).toBe(true);
    expect(Command.isValidCommand(`${'RD'.repeat(7)}R`)).toBe(false);
    expect(Command.isValidCommand('r')).toBe(false);
    expect(Command.isValidCommand('RDX')).toBe(false);
    expect(Command.isValidCommand('R D')).toBe(false);
    expect(Command.isValidCommand('↑↓')).toBe(false);
  });
});
