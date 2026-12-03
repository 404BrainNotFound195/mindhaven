/**
 * MindHaven chess engine — complete rules + alpha-beta search.
 * 0x88 board representation. Moves are encoded as integers:
 *   from (bits 0-6) | to (7-13) | promo piece type (14-16) | flags (17-20)
 * Supports castling, en passant, promotion, check/checkmate/stalemate, 50-move rule,
 * threefold repetition and insufficient material.
 */
export const WHITE = 0, BLACK = 8;
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const F_CAPTURE = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8;
const KNIGHT_OFF = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_OFF = [-17, -15, 15, 17];
const ROOK_OFF = [-16, -1, 1, 16];
const KING_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];
const PIECE_CHARS = ' pnbrqk';

export const mFrom = (m) => m & 127;
export const mTo = (m) => (m >> 7) & 127;
export const mPromo = (m) => (m >> 14) & 7;
export const mFlags = (m) => (m >> 17) & 15;
const encode = (from, to, promo = 0, flags = 0) => from | (to << 7) | (promo << 14) | (flags << 17);

export const sqName = (sq) => 'abcdefgh'[sq & 7] + ((sq >> 4) + 1);
export const sqFromName = (n) => (n.charCodeAt(0) - 97) + (Number(n[1]) - 1) * 16;
export const typeOf = (p) => p & 7;
export const colorOf = (p) => p & 8;

// ---- Zobrist hashing (two 32-bit halves for a 64-bit key)
let seed = 0x9e3779b9;
const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
const Z_PIECE_LO = new Uint32Array(16 * 128), Z_PIECE_HI = new Uint32Array(16 * 128);
for (let i = 0; i < 16 * 128; i++) { Z_PIECE_LO[i] = rnd32(); Z_PIECE_HI[i] = rnd32(); }
const Z_CASTLE_LO = new Uint32Array(16), Z_CASTLE_HI = new Uint32Array(16);
for (let i = 0; i < 16; i++) { Z_CASTLE_LO[i] = rnd32(); Z_CASTLE_HI[i] = rnd32(); }
const Z_EP_LO = new Uint32Array(128), Z_EP_HI = new Uint32Array(128);
for (let i = 0; i < 128; i++) { Z_EP_LO[i] = rnd32(); Z_EP_HI[i] = rnd32(); }
const Z_SIDE_LO = rnd32(), Z_SIDE_HI = rnd32();

// Castling right masks: moving from/to these squares clears rights.
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0x00] = 15 & ~2; CASTLE_MASK[0x07] = 15 & ~1; CASTLE_MASK[0x04] = 15 & ~3;
CASTLE_MASK[0x70] = 15 & ~8; CASTLE_MASK[0x77] = 15 & ~4; CASTLE_MASK[0x74] = 15 & ~12;

export class Position {
  constructor(fen = START_FEN) { this.load(fen); }

  load(fen) {
    this.board = new Int8Array(128);
    this.kings = [0, 0];
    this.stack = [];
    this.hashHistory = [];
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error('Invalid FEN');
    let rank = 7, file = 0;
    for (const ch of parts[0]) {
      if (ch === '/') { rank--; file = 0; continue; }
      if (/\d/.test(ch)) { file += Number(ch); continue; }
      const lower = ch.toLowerCase();
      const type = PIECE_CHARS.indexOf(lower);
      if (type < 1) throw new Error('Invalid FEN piece');
      const color = ch === lower ? BLACK : WHITE;
      const sq = rank * 16 + file;
      this.board[sq] = type | color;
      if (type === KING) this.kings[color >> 3] = sq;
      file++;
    }
    this.turn = parts[1] === 'b' ? BLACK : WHITE;
    this.castling = 0;
    if (parts[2].includes('K')) this.castling |= 1;
    if (parts[2].includes('Q')) this.castling |= 2;
    if (parts[2].includes('k')) this.castling |= 4;
    if (parts[2].includes('q')) this.castling |= 8;
    this.ep = parts[3] !== '-' ? sqFromName(parts[3]) : -1;
    this.halfmove = Number(parts[4] || 0);
    this.fullmove = Number(parts[5] || 1);
    this.computeHash();
  }

  computeHash() {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = this.board[sq];
      if (p) { lo ^= Z_PIECE_LO[p * 128 + sq]; hi ^= Z_PIECE_HI[p * 128 + sq]; }
    }
    lo ^= Z_CASTLE_LO[this.castling]; hi ^= Z_CASTLE_HI[this.castling];
    if (this.ep >= 0) { lo ^= Z_EP_LO[this.ep]; hi ^= Z_EP_HI[this.ep]; }
    if (this.turn === BLACK) { lo ^= Z_SIDE_LO; hi ^= Z_SIDE_HI; }
    this.hashLo = lo >>> 0; this.hashHi = hi >>> 0;
  }

  fen() {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 16 + f];
        if (!p) { empty++; continue; }
        if (empty) { s += empty; empty = 0; }
        const c = PIECE_CHARS[typeOf(p)];
        s += colorOf(p) === WHITE ? c.toUpperCase() : c;
      }
      if (empty) s += empty;
      if (r) s += '/';
    }
    let cr = '';
    if (this.castling & 1) cr += 'K'; if (this.castling & 2) cr += 'Q';
    if (this.castling & 4) cr += 'k'; if (this.castling & 8) cr += 'q';
    return `${s} ${this.turn === WHITE ? 'w' : 'b'} ${cr || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.halfmove} ${this.fullmove}`;
  }

  /** Is `sq` attacked by side `by`? */
  attacked(sq, by) {
    const b = this.board;
    // pawns
    if (by === WHITE) {
      if (!((sq - 15) & 0x88) && b[sq - 15] === (PAWN | WHITE)) return true;
      if (!((sq - 17) & 0x88) && b[sq - 17] === (PAWN | WHITE)) return true;
    } else {
      if (!((sq + 15) & 0x88) && b[sq + 15] === (PAWN | BLACK)) return true;
      if (!((sq + 17) & 0x88) && b[sq + 17] === (PAWN | BLACK)) return true;
    }
    for (let i = 0; i < 8; i++) {
      const t = sq + KNIGHT_OFF[i];
      if (!(t & 0x88) && b[t] === (KNIGHT | by)) return true;
    }
    for (let i = 0; i < 8; i++) {
      const t = sq + KING_OFF[i];
      if (!(t & 0x88) && b[t] === (KING | by)) return true;
    }
    for (let i = 0; i < 4; i++) {
      const d = BISHOP_OFF[i];
      for (let t = sq + d; !(t & 0x88); t += d) {
        const p = b[t];
        if (p) { if (p === (BISHOP | by) || p === (QUEEN | by)) return true; break; }
      }
    }
    for (let i = 0; i < 4; i++) {
      const d = ROOK_OFF[i];
      for (let t = sq + d; !(t & 0x88); t += d) {
        const p = b[t];
        if (p) { if (p === (ROOK | by) || p === (QUEEN | by)) return true; break; }
      }
    }
    return false;
  }

  inCheck(color = this.turn) { return this.attacked(this.kings[color >> 3], color ^ 8); }

  /** Pseudo-legal move generation. */
  pseudoMoves(capturesOnly = false) {
    const moves = [];
    const b = this.board, us = this.turn, them = us ^ 8;
    const fwd = us === WHITE ? 16 : -16;
    const startRank = us === WHITE ? 1 : 6, promoRank = us === WHITE ? 7 : 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p || colorOf(p) !== us) continue;
      const type = typeOf(p);
      if (type === PAWN) {
        const one = sq + fwd;
        const pushPromo = (to, flags) => {
          if ((to >> 4) === promoRank) {
            for (const pr of [QUEEN, ROOK, BISHOP, KNIGHT]) moves.push(encode(sq, to, pr, flags));
          } else moves.push(encode(sq, to, 0, flags));
        };
        if (!(one & 0x88) && !b[one]) {
          if (!capturesOnly || (one >> 4) === promoRank) pushPromo(one, 0);
          const two = one + fwd;
          if (!capturesOnly && (sq >> 4) === startRank && !b[two]) moves.push(encode(sq, two, 0, F_DOUBLE));
        }
        for (const d of [fwd - 1, fwd + 1]) {
          const t = sq + d;
          if (t & 0x88) continue;
          if (b[t] && colorOf(b[t]) === them) pushPromo(t, F_CAPTURE);
          else if (t === this.ep) moves.push(encode(sq, t, 0, F_CAPTURE | F_EP));
        }
      } else if (type === KNIGHT || type === KING) {
        const offs = type === KNIGHT ? KNIGHT_OFF : KING_OFF;
        for (let i = 0; i < 8; i++) {
          const t = sq + offs[i];
          if (t & 0x88) continue;
          const q = b[t];
          if (!q) { if (!capturesOnly) moves.push(encode(sq, t)); }
          else if (colorOf(q) === them) moves.push(encode(sq, t, 0, F_CAPTURE));
        }
        if (type === KING && !capturesOnly) this._castles(sq, moves);
      } else {
        const offs = type === BISHOP ? BISHOP_OFF : type === ROOK ? ROOK_OFF : KING_OFF;
        for (let i = 0; i < offs.length; i++) {
          const d = offs[i];
          for (let t = sq + d; !(t & 0x88); t += d) {
            const q = b[t];
            if (!q) { if (!capturesOnly) moves.push(encode(sq, t)); continue; }
            if (colorOf(q) === them) moves.push(encode(sq, t, 0, F_CAPTURE));
            break;
          }
        }
      }
    }
    return moves;
  }

  _castles(sq, moves) {
    const b = this.board, us = this.turn, them = us ^ 8;
    if (us === WHITE && sq === 0x04) {
      if ((this.castling & 1) && !b[5] && !b[6] && b[7] === (ROOK | WHITE) && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them))
        moves.push(encode(4, 6, 0, F_CASTLE));
      if ((this.castling & 2) && !b[3] && !b[2] && !b[1] && b[0] === (ROOK | WHITE) && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them))
        moves.push(encode(4, 2, 0, F_CASTLE));
    } else if (us === BLACK && sq === 0x74) {
      if ((this.castling & 4) && !b[0x75] && !b[0x76] && b[0x77] === (ROOK | BLACK) && !this.attacked(0x74, them) && !this.attacked(0x75, them) && !this.attacked(0x76, them))
        moves.push(encode(0x74, 0x76, 0, F_CASTLE));
      if ((this.castling & 8) && !b[0x73] && !b[0x72] && !b[0x71] && b[0x70] === (ROOK | BLACK) && !this.attacked(0x74, them) && !this.attacked(0x73, them) && !this.attacked(0x72, them))
        moves.push(encode(0x74, 0x72, 0, F_CASTLE));
    }
  }

  _xorPiece(p, sq) { this.hashLo ^= Z_PIECE_LO[p * 128 + sq]; this.hashHi ^= Z_PIECE_HI[p * 128 + sq]; }

  /** Make a move. Returns false (and restores) if it leaves own king in check. */
  make(m) {
    const b = this.board, from = mFrom(m), to = mTo(m), flags = mFlags(m), promo = mPromo(m);
    const piece = b[from], us = this.turn;
    const captured = flags & F_EP ? b[to + (us === WHITE ? -16 : 16)] : b[to];
    this.stack.push({ m, captured, castling: this.castling, ep: this.ep, halfmove: this.halfmove, lo: this.hashLo, hi: this.hashHi });
    this.hashHistory.push(this.hashLo ^ (this.hashHi * 7));

    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep]; this.hashHi ^= Z_EP_HI[this.ep]; }
    this.hashLo ^= Z_CASTLE_LO[this.castling]; this.hashHi ^= Z_CASTLE_HI[this.castling];

    this._xorPiece(piece, from);
    b[from] = 0;
    if (flags & F_EP) {
      const capSq = to + (us === WHITE ? -16 : 16);
      this._xorPiece(b[capSq], capSq); b[capSq] = 0;
    } else if (captured) this._xorPiece(captured, to);
    const placed = promo ? (promo | us) : piece;
    b[to] = placed; this._xorPiece(placed, to);

    if (flags & F_CASTLE) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; }
      else if (to === 0x76) { rf = 0x77; rt = 0x75; } else { rf = 0x70; rt = 0x73; }
      const rook = b[rf];
      this._xorPiece(rook, rf); b[rf] = 0; b[rt] = rook; this._xorPiece(rook, rt);
    }
    if (typeOf(piece) === KING) this.kings[us >> 3] = to;

    this.castling &= CASTLE_MASK[from] & CASTLE_MASK[to];
    this.ep = flags & F_DOUBLE ? from + (us === WHITE ? 16 : -16) : -1;
    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep]; this.hashHi ^= Z_EP_HI[this.ep]; }
    this.hashLo ^= Z_CASTLE_LO[this.castling]; this.hashHi ^= Z_CASTLE_HI[this.castling];
    this.halfmove = typeOf(piece) === PAWN || captured ? 0 : this.halfmove + 1;
    if (us === BLACK) this.fullmove++;
    this.turn ^= 8;
    this.hashLo ^= Z_SIDE_LO; this.hashHi ^= Z_SIDE_HI;
    this.hashLo >>>= 0; this.hashHi >>>= 0;

    if (this.attacked(this.kings[us >> 3], this.turn)) { this.unmake(); return false; }
    return true;
  }

  unmake() {
    const st = this.stack.pop();
    this.hashHistory.pop();
    const { m, captured } = st;
    const b = this.board, from = mFrom(m), to = mTo(m), flags = mFlags(m), promo = mPromo(m);
    this.turn ^= 8;
    const us = this.turn;
    if (us === BLACK) this.fullmove--;
    const moved = promo ? (PAWN | us) : b[to];
    b[from] = moved;
    b[to] = 0;
    if (flags & F_EP) b[to + (us === WHITE ? -16 : 16)] = captured;
    else b[to] = captured;
    if (flags & F_CASTLE) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; }
      else if (to === 0x76) { rf = 0x77; rt = 0x75; } else { rf = 0x70; rt = 0x73; }
      b[rf] = b[rt]; b[rt] = 0;
    }
    if (typeOf(moved) === KING) this.kings[us >> 3] = from;
    this.castling = st.castling; this.ep = st.ep; this.halfmove = st.halfmove;
    this.hashLo = st.lo; this.hashHi = st.hi;
    return m;
  }

  makeNull() {
    this.stack.push({ m: 0, captured: 0, castling: this.castling, ep: this.ep, halfmove: this.halfmove, lo: this.hashLo, hi: this.hashHi, isNull: true });
    this.hashHistory.push(this.hashLo ^ (this.hashHi * 7));
    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep]; this.hashHi ^= Z_EP_HI[this.ep]; }
    this.ep = -1;
    this.turn ^= 8;
    this.hashLo = (this.hashLo ^ Z_SIDE_LO) >>> 0; this.hashHi = (this.hashHi ^ Z_SIDE_HI) >>> 0;
  }
  unmakeNull() {
    const st = this.stack.pop(); this.hashHistory.pop();
    this.turn ^= 8; this.ep = st.ep; this.hashLo = st.lo; this.hashHi = st.hi;
  }

  legalMoves() {
    const out = [];
    for (const m of this.pseudoMoves()) if (this.make(m)) { this.unmake(); out.push(m); }
    return out;
  }

  /** Number of times the current position occurred before (for repetition). */
  repetitions() {
    const key = this.hashLo ^ (this.hashHi * 7);
    let n = 0;
    const h = this.hashHistory;
    for (let i = h.length - 2, k = 0; i >= 0 && k < this.halfmove; i -= 2, k += 2) if (h[i] === key) n++;
    return n;
  }

  insufficientMaterial() {
    const counts = { minor: 0, other: 0 };
    const bishops = [];
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = this.board[sq]; if (!p) continue;
      const t = typeOf(p);
      if (t === KING) continue;
      if (t === KNIGHT) counts.minor++;
      else if (t === BISHOP) { counts.minor++; bishops.push(((sq >> 4) + (sq & 7)) & 1); }
      else counts.other++;
    }
    if (counts.other) return false;
    if (counts.minor <= 1) return true;
    // Only bishops, all on the same colour squares.
    return bishops.length === counts.minor && bishops.every((c) => c === bishops[0]);
  }

  /** Game status: {over, result: '1-0'|'0-1'|'1/2-1/2', reason} */
  status() {
    const moves = this.legalMoves();
    if (!moves.length) {
      if (this.inCheck()) return { over: true, result: this.turn === WHITE ? '0-1' : '1-0', reason: 'checkmate' };
      return { over: true, result: '1/2-1/2', reason: 'stalemate' };
    }
    if (this.halfmove >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty-move rule' };
    if (this.repetitions() >= 2) return { over: true, result: '1/2-1/2', reason: 'threefold repetition' };
    if (this.insufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'insufficient material' };
    return { over: false, check: this.inCheck(), moves };
  }

  /** Standard Algebraic Notation for a legal move (must be called before making it). */
  san(m) {
    const from = mFrom(m), to = mTo(m), flags = mFlags(m), promo = mPromo(m);
    const piece = this.board[from], type = typeOf(piece);
    let s;
    if (flags & F_CASTLE) s = (to & 7) === 6 ? 'O-O' : 'O-O-O';
    else {
      s = '';
      if (type === PAWN) {
        if (flags & F_CAPTURE) s += 'abcdefgh'[from & 7] + 'x';
        s += sqName(to);
        if (promo) s += '=' + 'NBRQ'[[KNIGHT, BISHOP, ROOK, QUEEN].indexOf(promo)];
      } else {
        s += '  NBRQK'[type];
        const others = this.legalMoves().filter((o) => o !== m && mTo(o) === to && this.board[mFrom(o)] === piece);
        if (others.length) {
          const sameFile = others.some((o) => (mFrom(o) & 7) === (from & 7));
          const sameRank = others.some((o) => (mFrom(o) >> 4) === (from >> 4));
          if (!sameFile) s += 'abcdefgh'[from & 7];
          else if (!sameRank) s += (from >> 4) + 1;
          else s += sqName(from);
        }
        if (flags & F_CAPTURE) s += 'x';
        s += sqName(to);
      }
    }
    if (this.make(m)) {
      if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
      this.unmake();
    }
    return s;
  }

  uci(m) { return sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? ' pnbrq'[mPromo(m)] : ''); }

  moveFromUci(str) {
    const from = sqFromName(str.slice(0, 2)), to = sqFromName(str.slice(2, 4));
    const promo = str[4] ? PIECE_CHARS.indexOf(str[4]) : 0;
    return this.legalMoves().find((m) => mFrom(m) === from && mTo(m) === to && mPromo(m) === promo) ?? null;
  }

  piecesAt() {
    const out = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const p = this.board[r * 16 + f];
      if (p) out.push({ sq: r * 16 + f, piece: p });
    }
    return out;
  }
}

export function perft(pos, depth) {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of pos.pseudoMoves()) {
    if (!pos.make(m)) continue;
    n += depth === 1 ? 1 : perft(pos, depth - 1);
    pos.unmake();
  }
  return n;
}

// ======================================================================= Evaluation
const VALUE = [0, 100, 320, 330, 500, 900, 0];
const PST = {
  [PAWN]: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [KNIGHT]: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [BISHOP]: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [ROOK]: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [QUEEN]: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  KING_MG: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  KING_EG: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
};
const PHASE_W = [0, 0, 1, 1, 2, 4, 0];

/** Static evaluation from the side-to-move's perspective (centipawns). */
export function evaluate(pos) {
  const b = pos.board;
  let mg = 0, kingMg = 0, kingEg = 0, phase = 0;
  let bishops = [0, 0];
  const pawnFiles = [new Int8Array(8), new Int8Array(8)];
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = b[sq]; if (!p) continue;
    const t = typeOf(p), white = colorOf(p) === WHITE;
    const r = sq >> 4, f = sq & 7;
    const idx = white ? (7 - r) * 8 + f : r * 8 + f;
    const sign = white ? 1 : -1;
    phase += PHASE_W[t];
    if (t === KING) { kingMg += sign * PST.KING_MG[idx]; kingEg += sign * PST.KING_EG[idx]; continue; }
    mg += sign * (VALUE[t] + PST[t][idx]);
    if (t === BISHOP) bishops[white ? 0 : 1]++;
    if (t === PAWN) pawnFiles[white ? 0 : 1][f]++;
  }
  if (bishops[0] >= 2) mg += 30;
  if (bishops[1] >= 2) mg -= 30;
  // doubled / isolated pawns
  for (let c = 0; c < 2; c++) {
    const sign = c === 0 ? 1 : -1, pf = pawnFiles[c];
    for (let f = 0; f < 8; f++) {
      if (!pf[f]) continue;
      if (pf[f] > 1) mg -= sign * 12 * (pf[f] - 1);
      if (!(f > 0 && pf[f - 1]) && !(f < 7 && pf[f + 1])) mg -= sign * 10;
    }
  }
  phase = Math.min(phase, 24);
  const score = mg + (kingMg * phase + kingEg * (24 - phase)) / 24;
  return pos.turn === WHITE ? score : -score;
}

// ======================================================================= Search
export const MATE = 100000;
const TT_SIZE = 1 << 20;
const TT_MASK = TT_SIZE - 1;
const EXACT = 0, LOWER = 1, UPPER = 2;

export class Searcher {
  constructor() {
    this.ttKey = new Uint32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE);
    this.ttScore = new Int32Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE);
    this.ttFlag = new Uint8Array(TT_SIZE);
    this.history = new Int32Array(128 * 128);
    this.killers = [];
  }

  _probe(pos) {
    const i = pos.hashLo & TT_MASK;
    return this.ttKey[i] === pos.hashHi ? i : -1;
  }
  _store(pos, depth, score, flag, move) {
    const i = pos.hashLo & TT_MASK;
    if (this.ttKey[i] !== pos.hashHi || depth >= this.ttDepth[i]) {
      this.ttKey[i] = pos.hashHi; this.ttDepth[i] = depth; this.ttScore[i] = score; this.ttFlag[i] = flag; this.ttMove[i] = move;
    }
  }

  _order(pos, moves, ttMove, ply) {
    const b = pos.board;
    const k = this.killers[ply] || [];
    const scores = moves.map((m) => {
      if (m === ttMove) return 1e7;
      const f = mFlags(m);
      if (f & F_CAPTURE) {
        const victim = f & F_EP ? PAWN : typeOf(b[mTo(m)]);
        return 1e6 + VALUE[victim] * 10 - VALUE[typeOf(b[mFrom(m)])] / 10;
      }
      if (mPromo(m) === QUEEN) return 9e5;
      if (m === k[0]) return 8e5;
      if (m === k[1]) return 7e5;
      return this.history[mFrom(m) * 128 + mTo(m)];
    });
    const idx = moves.map((_, i) => i).sort((a, c) => scores[c] - scores[a]);
    return idx.map((i) => moves[i]);
  }

  _timeUp() {
    if ((++this.nodes & 2047) === 0 && performance.now() > this.deadline) this.stopped = true;
    return this.stopped;
  }

  quiesce(pos, alpha, beta, ply) {
    if (this._timeUp()) return 0;
    const stand = evaluate(pos);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 60) return stand;
    const moves = this._order(pos, pos.pseudoMoves(true), 0, ply);
    for (const m of moves) {
      // delta pruning
      const f = mFlags(m);
      if ((f & F_CAPTURE) && !mPromo(m)) {
        const victim = f & F_EP ? PAWN : typeOf(pos.board[mTo(m)]);
        if (stand + VALUE[victim] + 200 < alpha) continue;
      }
      if (!pos.make(m)) continue;
      const score = -this.quiesce(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (this.stopped) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  search(pos, depth, alpha, beta, ply, allowNull = true) {
    if (this._timeUp()) return 0;
    const isRoot = ply === 0;
    if (!isRoot && (pos.halfmove >= 100 || pos.repetitions() >= 1)) return 0;
    const inCheck = pos.inCheck();
    if (inCheck) depth++;
    if (depth <= 0) return this.quiesce(pos, alpha, beta, ply);

    const origAlpha = alpha;
    let ttMove = 0;
    const ti = this._probe(pos);
    if (ti >= 0) {
      ttMove = this.ttMove[ti];
      if (!isRoot && this.ttDepth[ti] >= depth) {
        let s = this.ttScore[ti];
        if (s > MATE - 1000) s -= ply; else if (s < -MATE + 1000) s += ply;
        const fl = this.ttFlag[ti];
        if (fl === EXACT) return s;
        if (fl === LOWER && s >= beta) return s;
        if (fl === UPPER && s <= alpha) return s;
      }
    }

    // Null-move pruning
    if (allowNull && !inCheck && !isRoot && depth >= 3 && this._hasPieces(pos)) {
      pos.makeNull();
      const s = -this.search(pos, depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.unmakeNull();
      if (this.stopped) return 0;
      if (s >= beta) return beta;
    }

    const moves = this._order(pos, pos.pseudoMoves(), ttMove, ply);
    let legal = 0, best = -Infinity, bestMove = 0;
    for (const m of moves) {
      if (!pos.make(m)) continue;
      legal++;
      let score;
      const quiet = !(mFlags(m) & F_CAPTURE) && !mPromo(m);
      if (legal > 4 && depth >= 3 && quiet && !inCheck && !pos.inCheck()) {
        score = -this.search(pos, depth - 2, -alpha - 1, -alpha, ply + 1);
        if (score > alpha) score = -this.search(pos, depth - 1, -beta, -alpha, ply + 1);
      } else if (legal > 1) {
        score = -this.search(pos, depth - 1, -alpha - 1, -alpha, ply + 1);
        if (score > alpha && score < beta) score = -this.search(pos, depth - 1, -beta, -alpha, ply + 1);
      } else {
        score = -this.search(pos, depth - 1, -beta, -alpha, ply + 1);
      }
      pos.unmake();
      if (this.stopped) return 0;
      if (score > best) { best = score; bestMove = m; if (isRoot) this.rootBest = m; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          const k = (this.killers[ply] ||= [0, 0]);
          if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
          this.history[mFrom(m) * 128 + mTo(m)] += depth * depth;
        }
        break;
      }
    }
    if (!legal) return inCheck ? -MATE + ply : 0;
    let stored = best;
    if (stored > MATE - 1000) stored += ply; else if (stored < -MATE + 1000) stored -= ply;
    this._store(pos, depth, stored, best <= origAlpha ? UPPER : best >= beta ? LOWER : EXACT, bestMove);
    return best;
  }

  _hasPieces(pos) {
    const us = pos.turn;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = pos.board[sq];
      if (p && colorOf(p) === us && typeOf(p) !== PAWN && typeOf(p) !== KING) return true;
    }
    return false;
  }

  /**
   * Find a move. options: {maxDepth, timeMs, noise (centipawns of randomness), blunder (probability of a random move)}
   */
  bestMove(pos, { maxDepth = 64, timeMs = 2000, noise = 0, blunder = 0, rand = Math.random } = {}) {
    const legal = pos.legalMoves();
    if (!legal.length) return null;
    if (legal.length === 1) return { move: legal[0], score: 0, depth: 0 };
    this.nodes = 0; this.stopped = false;
    this.deadline = performance.now() + timeMs;
    this.killers = [];
    this.history.fill(0);

    if (blunder && rand() < blunder) return { move: legal[Math.floor(rand() * legal.length)], score: 0, depth: 0 };

    if (noise > 0) {
      // Weak levels: score each root move at shallow depth then add random noise.
      const depth = Math.max(1, Math.min(maxDepth, 3));
      this.deadline = performance.now() + Math.max(timeMs, 500);
      let best = null, bestScore = -Infinity;
      for (const m of legal) {
        pos.make(m);
        const s = -this.search(pos, depth - 1, -MATE, MATE, 1) + (rand() * 2 - 1) * noise;
        pos.unmake();
        if (s > bestScore) { bestScore = s; best = m; }
      }
      return { move: best, score: bestScore, depth };
    }

    let result = { move: legal[0], score: 0, depth: 0 };
    for (let d = 1; d <= maxDepth; d++) {
      this.rootBest = 0;
      const score = this.search(pos, d, -MATE - 1, MATE + 1, 0);
      if (this.stopped) {
        if (this.rootBest && legal.includes(this.rootBest)) result = { move: this.rootBest, score: result.score, depth: d - 1 };
        break;
      }
      if (this.rootBest) result = { move: this.rootBest, score, depth: d };
      if (Math.abs(score) > MATE - 100) break; // found mate
      if (performance.now() > this.deadline - timeMs * 0.45 && d >= 2) break; // not enough time for next iteration
    }
    return result;
  }
}

export const LEVELS = [
  { id: 1, name: 'Beginner', elo: '~600', opts: { maxDepth: 1, timeMs: 300, noise: 260, blunder: 0.15 } },
  { id: 2, name: 'Casual', elo: '~900', opts: { maxDepth: 2, timeMs: 400, noise: 120, blunder: 0.05 } },
  { id: 3, name: 'Intermediate', elo: '~1200', opts: { maxDepth: 3, timeMs: 600, noise: 40 } },
  { id: 4, name: 'Advanced', elo: '~1500', opts: { maxDepth: 5, timeMs: 1500 } },
  { id: 5, name: 'Expert', elo: '~1800', opts: { maxDepth: 64, timeMs: 3500 } },
];
