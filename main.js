const handle_player_element = (thought) => {
    const { player_id, player_data, application_state } = thought;
    const { dom_elements, players, room } = application_state;

    let player_representation = players[player_id];

    const is_player_disconnected = !player_data;
    if (is_player_disconnected) {
        if (player_representation && player_representation.element) {
            player_representation.element.remove();
        }
        delete players[player_id];
        return thought;
    }

    const is_new_player = !player_representation;
    if (is_new_player) {
        const player_element = document.createElement('div');
        player_element.id = `player-${player_id}`;
        player_element.className = 'player_representation';
        dom_elements.game_container.appendChild(player_element);

        const player_avatar = document.createElement('img');
        player_avatar.className = 'player_avatar';
        player_element.appendChild(player_avatar);

        const player_name_element = document.createElement('div');
        player_name_element.className = 'player_name';
        player_element.appendChild(player_name_element);
        
        players[player_id] = { 
            element: player_element,
            avatar: player_avatar,
            name_element: player_name_element
        };
        player_representation = players[player_id];
    }
    
    const has_position = typeof player_data.x === 'number' && typeof player_data.y === 'number';
    if (has_position) {
        player_representation.element.style.left = `${player_data.x}px`;
        player_representation.element.style.top = `${player_data.y}px`;
    }

    const peer_information = room.peers[player_id];
    if (peer_information) {
        player_representation.avatar.src = peer_information.avatarUrl;
        player_representation.name_element.textContent = peer_information.username;
    }
    
    return thought;
};

const process_presence_update = (thought) => {
    const { presence, application_state } = thought;
    const all_known_player_ids = new Set([
        ...Object.keys(presence), 
        ...Object.keys(application_state.players)
    ]);
    
    all_known_player_ids.forEach(player_id => {
        handle_player_element({
            player_id: player_id,
            player_data: presence[player_id],
            application_state: application_state
        });
    });

    return thought;
};

const bind_user_input_listener = (thought) => {
    const { application_state } = thought;
    document.addEventListener('mousemove', (mouse_event) => {
        application_state.room.updatePresence({
            x: mouse_event.clientX,
            y: mouse_event.clientY
        });
    });
    return thought;
};

const subscribe_to_room_events = (thought) => {
    const { application_state } = thought;
    application_state.room.subscribePresence((current_presence) => {
        process_presence_update({
            presence: current_presence,
            application_state: application_state
        });
    });
    return thought;
};

const initialize_room_connection = (thought) => {
    return new Promise((resolve, reject) => 
        thought.application_state.room.initialize()
            .then(() => resolve(thought))
            .catch(reject)
    );
};

const cache_dom_elements = (thought) => {
    thought.application_state.dom_elements.game_container = document.getElementById('game_container');
    return thought;
};

const initialize_application = () => {
    const application_state = {
        room: new WebsimSocket(),
        dom_elements: {},
        players: {}
    };
    
    const initial_thought = { application_state };

    Promise.resolve(initial_thought)
        .then(cache_dom_elements)
        .then(initialize_room_connection)
        .then(subscribe_to_room_events)
        .then(bind_user_input_listener)
        .catch(console.error);
};

window.addEventListener('DOMContentLoaded', initialize_application);

