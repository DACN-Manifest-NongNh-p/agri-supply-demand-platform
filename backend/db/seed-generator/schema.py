"""Reads the Flyway schema (V1__farmora_schema.sql) and checks seed rows against it without a database.

Checked for every row: known columns, NOT NULL, varchar length, primary key and UNIQUE keys, foreign keys (the
referenced row must exist), and every CHECK constraint, evaluated with SQL's three-valued logic (a CHECK fails only
when it is FALSE, not when it is NULL).
"""
import datetime as dt
import decimal
import re

Decimal = decimal.Decimal


class Column:
    def __init__(self, name, typ, not_null, default):
        self.name, self.type, self.not_null, self.default = name, typ, not_null, default

    @property
    def max_len(self):
        m = re.match(r"(?:varchar|char)\((\d+)\)", self.type)
        return int(m.group(1)) if m else None


class Table:
    def __init__(self, name):
        self.name = name
        self.cols = {}
        self.order = []
        self.pk = []
        self.uniques = []
        self.fks = []          # (column, target table)
        self.checks = []       # (name, expression)

    def add_col(self, col):
        self.cols[col.name] = col
        self.order.append(col.name)


def parse(path):
    sql = open(path, encoding="utf-8").read()
    tables = {}
    for m in re.finditer(r"^CREATE TABLE (\w+) \((.*?)^\);", sql, re.S | re.M):
        t = Table(m.group(1))
        for raw in m.group(2).split("\n"):
            line = raw.split(" -- ")[0].strip().rstrip(",").strip()
            if not line or line.startswith("--"):
                continue
            if line.startswith("CONSTRAINT"):
                _add_constraint(t, line)
                continue
            parts = line.split()
            name, typ = parts[0], parts[1]
            rest = " ".join(parts[2:])
            not_null = "NOT NULL" in rest
            dm = re.search(r"DEFAULT (.+)$", rest)
            t.add_col(Column(name, typ, not_null, dm.group(1) if dm else None))
        tables[t.name] = t
    for m in re.finditer(r"^ALTER TABLE (\w+) ADD (CONSTRAINT .*);$", sql, re.M):
        _add_constraint(tables[m.group(1)], m.group(2))
    return tables


def _add_constraint(t, line):
    m = re.match(r"CONSTRAINT (\w+) (.*)$", line)
    name, body = m.group(1), m.group(2)
    if body.startswith("PRIMARY KEY"):
        t.pk = [x.strip() for x in re.search(r"\((.*)\)", body).group(1).split(",")]
    elif body.startswith("UNIQUE"):
        t.uniques.append([x.strip() for x in re.search(r"\((.*)\)", body).group(1).split(",")])
    elif body.startswith("FOREIGN KEY"):
        fm = re.match(r"FOREIGN KEY \((\w+)\) REFERENCES (\w+) \(id\)", body)
        t.fks.append((fm.group(1), fm.group(2)))
    elif body.startswith("CHECK"):
        t.checks.append((name, body[len("CHECK"):].strip()))


# --------------------------------------------------------------------------------------------- CHECK evaluator
TOKEN = re.compile(r"\s*(?:(\d+\.\d+|\d+)|('(?:[^']|'')*')|(>=|<=|<>|!=|[=<>+\-*/(),~])|([A-Za-z_][A-Za-z0-9_]*))")


def tokenize(expr):
    out, pos = [], 0
    while pos < len(expr):
        m = TOKEN.match(expr, pos)
        if not m or m.end() == pos:
            if expr[pos:].strip() == "":
                break
            raise ValueError("cannot read %r at %d" % (expr, pos))
        num, s, op, word = m.groups()
        if num:
            out.append(("num", Decimal(num)))
        elif s:
            out.append(("str", s[1:-1].replace("''", "'")))
        elif op:
            out.append(("op", op))
        elif word:
            out.append(("word", word))
        pos = m.end()
    return out


class Parser:
    """Recursive descent over SQL boolean expressions; values use None for NULL."""

    def __init__(self, tokens, row):
        self.t, self.i, self.row = tokens, 0, row

    def peek(self, k=0):
        return self.t[self.i + k] if self.i + k < len(self.t) else (None, None)

    def kw(self, *words):
        typ, val = self.peek()
        return typ == "word" and val.upper() in words

    def take(self):
        tok = self.t[self.i]
        self.i += 1
        return tok

    def expect_op(self, op):
        tok = self.take()
        if tok != ("op", op):
            raise ValueError("expected %s, got %s" % (op, tok))

    def parse(self):
        v = self.or_()
        if self.i != len(self.t):
            raise ValueError("trailing tokens %s" % self.t[self.i:])
        return v

    def or_(self):
        v = self.and_()
        while self.kw("OR"):
            self.take()
            r = self.and_()
            v = True if (v is True or r is True) else (None if (v is None or r is None) else False)
        return v

    def and_(self):
        v = self.not_()
        while self.kw("AND"):
            self.take()
            r = self.not_()
            v = False if (v is False or r is False) else (None if (v is None or r is None) else True)
        return v

    def not_(self):
        if self.kw("NOT"):
            self.take()
            v = self.not_()
            return None if v is None else (not v)
        return self.cmp()

    def cmp(self):
        left = self.add()
        while True:
            if self.kw("IS"):
                self.take()
                neg = False
                if self.kw("NOT"):
                    self.take()
                    neg = True
                word = self.take()[1].upper()
                if word != "NULL":
                    raise ValueError("IS %s" % word)
                left = (left is not None) if neg else (left is None)
                continue
            neg = False
            if self.kw("NOT") and self.peek(1)[0] == "word" and self.peek(1)[1].upper() in ("IN", "BETWEEN"):
                self.take()
                neg = True
            if self.kw("IN"):
                self.take()
                self.expect_op("(")
                items = [self.add()]
                while self.peek() == ("op", ","):
                    self.take()
                    items.append(self.add())
                self.expect_op(")")
                if left is None:
                    left = None
                else:
                    hit = left in items
                    left = (not hit) if neg else hit
                continue
            if self.kw("BETWEEN"):
                self.take()
                lo = self.add()
                if not self.kw("AND"):
                    raise ValueError("BETWEEN without AND")
                self.take()
                hi = self.add()
                if None in (left, lo, hi):
                    left = None
                else:
                    hit = lo <= left <= hi
                    left = (not hit) if neg else hit
                continue
            typ, op = self.peek()
            if typ == "op" and op in ("=", "<>", "!=", "<", ">", "<=", ">=", "~"):
                self.take()
                right = self.add()
                if left is None or right is None:
                    left = None
                elif op == "~":
                    left = re.search(right, str(left)) is not None
                else:
                    a, b = _comparable(left, right)
                    left = {"=": a == b, "<>": a != b, "!=": a != b, "<": a < b, ">": a > b, "<=": a <= b,
                            ">=": a >= b}[op]
                continue
            return left

    def add(self):
        v = self.mul()
        while self.peek() in (("op", "+"), ("op", "-")):
            op = self.take()[1]
            r = self.mul()
            v = None if v is None or r is None else (v + r if op == "+" else v - r)
        return v

    def mul(self):
        v = self.unary()
        while self.peek() in (("op", "*"), ("op", "/")):
            op = self.take()[1]
            r = self.unary()
            v = None if v is None or r is None else (v * r if op == "*" else v / r)
        return v

    def unary(self):
        if self.peek() == ("op", "-"):
            self.take()
            v = self.unary()
            return None if v is None else -v
        return self.atom()

    def atom(self):
        typ, val = self.take()
        if typ == "num":
            return val
        if typ == "str":
            return val
        if typ == "op" and val == "(":
            v = self.or_()
            self.expect_op(")")
            return v
        if typ == "word":
            u = val.upper()
            if u == "NULL":
                return None
            if u == "TRUE":
                return True
            if u == "FALSE":
                return False
            if self.peek() == ("op", "("):          # function call, e.g. lower(x)
                self.take()
                arg = self.or_()
                self.expect_op(")")
                if val.lower() == "lower":
                    return None if arg is None else str(arg).lower()
                raise ValueError("function %s" % val)
            if val not in self.row:
                raise KeyError(val)
            return _value(self.row[val])
        raise ValueError("unexpected %s" % ((typ, val),))


def _value(v):
    if isinstance(v, bool) or v is None:
        return v
    if isinstance(v, (int, float)):
        return Decimal(str(v))
    return v


def _comparable(a, b):
    if isinstance(a, dt.datetime) and isinstance(b, dt.datetime):
        return a, b
    if isinstance(a, dt.date) and isinstance(b, dt.date):
        return a, b
    if isinstance(a, bool) or isinstance(b, bool):
        return a, b
    if isinstance(a, Decimal) and isinstance(b, Decimal):
        return a, b
    return a, b


def check_value(expr, row):
    return Parser(tokenize(expr), row).parse()


# --------------------------------------------------------------------------------------------- validation
def validate(tables, data):
    """data: {table: [row dict]} -> list of error strings."""
    errs = []
    keys = {}
    for name, rows in data.items():
        t = tables.get(name)
        if not t:
            errs.append("unknown table %s" % name)
            continue
        pk_seen = set()
        uq_seen = [set() for _ in t.uniques]
        for i, row in enumerate(rows):
            where = "%s[%d]" % (name, i)
            for c in row:
                if c not in t.cols:
                    errs.append("%s: unknown column %s" % (where, c))
            full = {c: row.get(c) for c in t.order}
            for c in t.order:
                col = t.cols[c]
                v = row.get(c)
                if v is None and col.not_null and col.default is None and c not in row:
                    errs.append("%s: %s is NOT NULL and has no default" % (where, c))
                elif v is None and col.not_null and c in row:
                    errs.append("%s: %s is NOT NULL" % (where, c))
                bad = _type_error(col.type, v)
                if bad:
                    errs.append("%s: %s (%s) %s" % (where, c, col.type, bad))
                if isinstance(v, str) and col.max_len and len(v) > col.max_len:
                    errs.append("%s: %s longer than %d (%d)" % (where, c, col.max_len, len(v)))
                if c not in row and col.default is not None:
                    full[c] = _default(col)
            pk = tuple(full.get(c) for c in t.pk)
            if None in pk and not (len(t.pk) == 1 and t.cols[t.pk[0]].default):
                errs.append("%s: primary key %s missing" % (where, t.pk))
            if pk in pk_seen:
                errs.append("%s: duplicate primary key %s" % (where, pk))
            pk_seen.add(pk)
            for k, u in enumerate(t.uniques):
                val = tuple(full.get(c) for c in u)
                if None in val:
                    continue
                if val in uq_seen[k]:
                    errs.append("%s: duplicate UNIQUE %s = %s" % (where, u, val))
                uq_seen[k].add(val)
            for cname, expr in t.checks:
                try:
                    if check_value(expr, full) is False:
                        errs.append("%s: CHECK %s fails: %s" % (where, cname, expr))
                except (KeyError, ValueError) as e:
                    errs.append("%s: CHECK %s not evaluated (%s)" % (where, cname, e))
        if len(t.pk) == 1:
            keys[name] = {r.get(t.pk[0]) for r in rows}
    for name, rows in data.items():
        t = tables[name]
        for i, row in enumerate(rows):
            for col, target in t.fks:
                v = row.get(col)
                if v is None:
                    continue
                if target not in keys:
                    errs.append("%s[%d]: %s -> %s, but %s has no seed rows" % (name, i, col, target, target))
                elif v not in keys[target]:
                    errs.append("%s[%d]: %s = %s not found in %s" % (name, i, col, v, target))
    return errs


def _default(col):
    d = col.default
    if d in ("TRUE", "FALSE"):
        return d == "TRUE"
    if re.fullmatch(r"-?\d+(\.\d+)?", d):
        return Decimal(d)
    if d.startswith("'") and d.endswith("'"):
        return d[1:-1]
    return "<default>"


def _type_error(typ, v):
    """Why a Python value does not fit a column type, or None."""
    if v is None:
        return None
    if typ == "date":
        return None if isinstance(v, dt.date) and not isinstance(v, dt.datetime) else "needs a date, got %r" % (v,)
    if typ == "timestamptz":
        return None if isinstance(v, dt.datetime) and v.tzinfo else "needs an aware datetime, got %r" % (v,)
    if typ == "boolean":
        return None if isinstance(v, bool) else "needs a boolean, got %r" % (v,)
    if typ == "jsonb":
        return None if isinstance(v, (dict, list)) else "needs JSON, got %r" % (v,)
    if typ in ("integer", "smallint", "bigint", "bigserial"):
        ok = isinstance(v, int) and not isinstance(v, bool) or (isinstance(v, Decimal) and v == v.to_integral_value())
        return None if ok else "needs an integer, got %r" % (v,)
    if typ.startswith("numeric"):
        if not isinstance(v, (int, Decimal)) or isinstance(v, bool):
            return "needs a number, got %r" % (v,)
        m = re.match(r"numeric\((\d+),(\d+)\)", typ)
        if m:
            p, scale = int(m.group(1)), int(m.group(2))
            d = Decimal(v)
            if d.as_tuple().exponent < -scale and d != d.quantize(Decimal(1).scaleb(-scale)):
                return "has more than %d decimals: %s" % (scale, v)
            if abs(d) >= Decimal(10) ** (p - scale):
                return "is too large: %s" % v
        return None
    if typ.startswith(("varchar", "char", "text")):
        return None if isinstance(v, str) else "needs text, got %r" % (v,)
    if typ == "uuid":
        return None if isinstance(v, str) and len(v) == 36 else "needs a uuid, got %r" % (v,)
    return None
