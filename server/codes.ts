import { randomInt } from 'node:crypto';

// Short words that are hard to mishear and mean no harm next to any animal.
const FIRST = ('amber ample autumn balmy bold brave breezy bright brisk bronze calm candid cheery chilly clever cloudy copper cosmic cosy crisp curly '
  + 'daring dizzy dreamy dusty eager early easy fancy fluffy fond frosty gentle giddy glad golden grand happy hardy hasty honest humble jolly jumpy keen kind '
  + 'lively loud loyal lucky lunar mellow merry mighty misty modest neat nimble noble patient plucky polite proud quick quiet rapid ready rosy royal rusty '
  + 'sandy shiny silent silver simple sleepy smooth snowy solar speedy spry steady sunny sweet swift tall tidy tiny velvet vivid warm wavy wild windy wise witty zesty').split(' ');
const SECOND = ('alpaca badger beaver bison bobcat camel cat cheetah condor cougar crab crane cricket dolphin donkey dragon duck eagle falcon ferret finch flamingo fox '
  + 'gecko gibbon giraffe goat goose hamster hedgehog heron hippo ibex iguana jackal jaguar kestrel kitten koala lemur leopard lion lizard llama lobster lynx magpie '
  + 'mammoth marmot meerkat mole monkey moose octopus ostrich otter owl panda panther parrot pelican penguin pigeon pony puffin puma puppy rabbit raccoon raven robin rooster '
  + 'salmon seagull seal sparrow spider squid squirrel stork swallow swan tiger toucan turtle walrus weasel whale wombat yak zebra').split(' ');

/** A room code that is easy to say aloud, such as brave-otter-42. */
export const newCode = (): string => `${FIRST[randomInt(FIRST.length)]}-${SECOND[randomInt(SECOND.length)]}-${randomInt(10, 100)}`;
