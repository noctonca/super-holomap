/* Lets DoTrack and DoLife go one order at a time. Included before their files, it makes every `switch` of theirs
   tell `stepped` first what it is about to switch on: the second time the big one of either function comes round, the
   order is done, and the answer is one that ends the function. */
static int begun, after, wanted, off;
static int stepped(const char *function, const char *what, int value);
/* The number of the text that the order says, or -1. */
static int spoken;
static void says(int text) { spoken = text; }
#define switch(x) switch (stepped(__func__, #x, (int)(x)))
